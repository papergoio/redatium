using Dapper;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Options;
using Nethereum.Contracts;
using Nethereum.Hex.HexTypes;
using Nethereum.JsonRpc.WebSocketClient;
using Nethereum.JsonRpc.WebSocketStreamingClient;
using Nethereum.RPC.Eth.DTOs;
using Nethereum.RPC.Reactive.Eth.Subscriptions;
using Nethereum.Web3;
using Npgsql;
using Redatium.Api.Entities.Blockchain;
using Redatium.Api.Interfaces;
using Nethereum.Util;
using System.Numerics;
using System.Text.Json;

namespace Redatium.Api.Services;

/// <summary>
/// Background service that continuously polls the blockchain for DataTransactionRecorded events
/// and updates the database accordingly
/// </summary>
public class BlockchainEventListenerService : BackgroundService
{
    private readonly ILogger<BlockchainEventListenerService> _logger;
    private readonly BlockchainSettings _blockchainSettings;
    private readonly string _connectionString;
    private readonly IServiceProvider _serviceProvider;
    private readonly IHubContext<Redatium.Api.Hubs.BlockchainHub> _hubContext;

    private Web3? _web3;
    private Contract? _contract;
    private Contract? _redatiumContract;
    private Contract? _registrationContract;
    private Contract? _transactionContract;
    private Event<DataTransactionRecordedEvent>? _dataTransactionEvent;
    private Event<RedatiumStoredEvent>? _redatiumStoredEvent;
    private Event<RedatiumStoredEvent>? _registrationEvent;
    private Event<RedatiumStoredEvent>? _transactionEvent;
    private Event<ChannelFundedEvent>? _channelFundedEvent;
    private Event<ChallengePlayedEvent>? _challengePlayedEvent;
    private Event<ChallengeRefutedEvent>? _challengeRefutedEvent;
    private Event<ChallengeRespondedEvent>? _challengeRespondedEvent;
    private Event<ChannelConcludedEvent>? _channelConcludedEvent;
    private Event<FundsWithdrawnEvent>? _fundsWithdrawnEvent;
    private long _lastProcessedBlock;
    private long _lastProcessedRegistrationBlock;
    private long _lastProcessedTransactionBlock;
    private long _lastProcessedStateChannelBlock;
    private int _requestCount; // Tracks RPC requests per polling cycle

    // WSS throttle — only poll every Nth block to reduce RPC usage
    private int _blocksSinceLastPoll = 0;
    private const int PollEveryNthBlock = 3;

    // Heartbeat watchdog — detect silent WebSocket disconnections
    private DateTime _lastBlockReceivedAt = DateTime.UtcNow;
    private const int WebSocketHeartbeatTimeoutSeconds = 120; // Sepolia ~12s blocks, so 120s = ~10 missed blocks

    // WebSocket connection fields (for subscriptions only, HTTP Web3 still used for RPC calls)
    private StreamingWebSocketClient? _webSocketClient;
    private bool _useWebSocket = false;
    private int _webSocketReconnectAttempts = 0;
    private CancellationTokenSource? _subscriptionCts;

    public BlockchainEventListenerService(
        ILogger<BlockchainEventListenerService> _logger,
        IOptions<BlockchainSettings> blockchainSettings,
        IConfiguration configuration,
        IServiceProvider serviceProvider,
        IHubContext<Redatium.Api.Hubs.BlockchainHub> hubContext)
    {
        this._logger = _logger;
        _blockchainSettings = blockchainSettings.Value;
        _connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("Connection string 'DefaultConnection' not found.");
        _serviceProvider = serviceProvider;
        _hubContext = hubContext;
        _lastProcessedBlock = _blockchainSettings.StartFromBlock;
        _lastProcessedRegistrationBlock = _blockchainSettings.StartFromBlock;
        _lastProcessedTransactionBlock = _blockchainSettings.StartFromBlock;
        _lastProcessedStateChannelBlock = _blockchainSettings.StartFromBlock;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("Blockchain Event Listener Service starting...");

        // Check if blockchain polling is enabled
        if (!_blockchainSettings.Enabled)
        {
            _logger.LogInformation("Blockchain event polling is disabled in configuration. Service will not start.");
            return;
        }

        // Initialize blockchain connection
        if (!await InitializeBlockchainConnectionAsync())
        {
            _logger.LogError("Failed to initialize blockchain connection. Service will not start.");
            return;
        }

        // Initialize sync states from database
        _logger.LogInformation("Loading blockchain sync state from database...");

        // Data transactions and data requests are on the SAME contract (ContractAddress)
        // So they share the same sync state and block tracking
        var dataTransactionsSyncState = await EnsureSyncStateAsync("data_transactions", _blockchainSettings.StartFromBlock);
        _lastProcessedBlock = dataTransactionsSyncState.LastProcessedBlock;
        _logger.LogInformation(
            "Data transactions/requests sync state loaded: LastProcessedBlock={Block} (shared contract: {Contract})",
            _lastProcessedBlock,
            _blockchainSettings.ContractAddress
        );

        if (_registrationEvent != null)
        {
            var registrationsSyncState = await EnsureSyncStateAsync("registrations", _blockchainSettings.StartFromBlock);
            _lastProcessedRegistrationBlock = registrationsSyncState.LastProcessedBlock;
            _logger.LogInformation("Registrations sync state loaded: LastProcessedBlock={Block}", _lastProcessedRegistrationBlock);
        }

        if (_transactionEvent != null)
        {
            var transactionsSyncState = await EnsureSyncStateAsync("transactions_started", _blockchainSettings.StartFromBlock);
            _lastProcessedTransactionBlock = transactionsSyncState.LastProcessedBlock;
            _logger.LogInformation("Transactions-started sync state loaded: LastProcessedBlock={Block}", _lastProcessedTransactionBlock);
        }

        if (_channelFundedEvent != null)
        {
            var stateChannelSyncState = await EnsureSyncStateAsync("state_channel", _blockchainSettings.StartFromBlock);
            _lastProcessedStateChannelBlock = stateChannelSyncState.LastProcessedBlock;
            _logger.LogInformation("State channel sync state loaded: LastProcessedBlock={Block}", _lastProcessedStateChannelBlock);
        }

        // Try to initialize WebSocket connection
        var webSocketInitialized = await InitializeWebSocketConnectionAsync();

        if (webSocketInitialized)
        {
            _logger.LogInformation(
                "Blockchain Event Listener Service started successfully in WebSocket mode. " +
                "Network: {Network}, Contract: {Contract}, WebSocket URL: {WebSocketUrl}, " +
                "Required Confirmations: {Confirmations}, Max Catchup: {MaxCatchup} blocks",
                _blockchainSettings.Network,
                _blockchainSettings.ContractAddress,
                _blockchainSettings.WebSocketRpcUrl,
                _blockchainSettings.RequiredConfirmations,
                _blockchainSettings.MaxCatchupBlocks
            );

            // Use WebSocket subscription mode
            await SubscribeToEventsAsync(stoppingToken);
        }
        else
        {
            _logger.LogInformation(
                "Blockchain Event Listener Service started successfully in HTTP polling mode. " +
                "Network: {Network}, Contract: {Contract}, Polling Interval: {Interval}s, " +
                "Required Confirmations: {Confirmations}, Max Catchup: {MaxCatchup} blocks",
                _blockchainSettings.Network,
                _blockchainSettings.ContractAddress,
                _blockchainSettings.EventPollingIntervalSeconds,
                _blockchainSettings.RequiredConfirmations,
                _blockchainSettings.MaxCatchupBlocks
            );

            // Main HTTP polling loop (fallback mode)
            while (!stoppingToken.IsCancellationRequested)
            {
                try
                {
                    await PollForEventsAsync(stoppingToken);
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Error during event polling cycle");
                }

                // Wait for next poll interval
                await Task.Delay(
                    TimeSpan.FromSeconds(_blockchainSettings.EventPollingIntervalSeconds),
                    stoppingToken
                );
            }
        }

        _logger.LogInformation("Blockchain Event Listener Service stopping...");

        // Cleanup WebSocket resources
        await CleanupWebSocketAsync();
    }

    /// <summary>
    /// Cleanup WebSocket resources on service shutdown
    /// </summary>
    private async Task CleanupWebSocketAsync()
    {
        try
        {
            if (_subscriptionCts != null)
            {
                _subscriptionCts.Cancel();
                _subscriptionCts.Dispose();
                _subscriptionCts = null;
                _logger.LogInformation("WebSocket subscriptions cancelled");
            }

            if (_webSocketClient != null)
            {
                await Task.Run(() => _webSocketClient.Dispose());
                _webSocketClient = null;
                _logger.LogInformation("WebSocket client disposed");
            }

            _useWebSocket = false;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error during WebSocket cleanup");
        }
    }

    /// <summary>
    /// Initialize Web3 connection and contract instance
    /// </summary>
    private async Task<bool> InitializeBlockchainConnectionAsync()
    {
        try
        {
            // Validate configuration
            if (string.IsNullOrWhiteSpace(_blockchainSettings.RpcUrl))
            {
                _logger.LogError("RPC URL is not configured");
                return false;
            }

            if (string.IsNullOrWhiteSpace(_blockchainSettings.ContractAddress))
            {
                _logger.LogError("Contract address is not configured");
                return false;
            }

            // Create Web3 instance (read-only, no account needed)
            _web3 = new Web3(_blockchainSettings.RpcUrl);

            // Load contract ABI
            var abiPath = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "Entities", "Blockchain", "SolidusDataMarketplace.abi.json");
            if (!File.Exists(abiPath))
            {
                _logger.LogError("Contract ABI file not found at: {AbiPath}", abiPath);
                return false;
            }

            var abi = await File.ReadAllTextAsync(abiPath);

            // Create contract instance
            _contract = _web3.Eth.GetContract(abi, _blockchainSettings.ContractAddress);

            // Get event
            _dataTransactionEvent = _contract.GetEvent<DataTransactionRecordedEvent>();

            // Load RedatiumRegistry contract ABI (same address, different ABI)
            var redatiumAbiPath = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "Entities", "Blockchain", "RedatiumRegistry.abi.json");
            if (!File.Exists(redatiumAbiPath))
            {
                _logger.LogWarning("RedatiumRegistry ABI file not found at: {AbiPath}. Data request polling will be disabled.", redatiumAbiPath);
            }
            else
            {
                var redatiumAbi = await File.ReadAllTextAsync(redatiumAbiPath);
                _redatiumContract = _web3.Eth.GetContract(redatiumAbi, _blockchainSettings.ContractAddress);
                _redatiumStoredEvent = _redatiumContract.GetEvent<RedatiumStoredEvent>();
                _logger.LogInformation("RedatiumRegistry contract initialized for data request polling");
            }

            // Load registration contract (separate address for user registration)
            if (!string.IsNullOrWhiteSpace(_blockchainSettings.RegistryContractAddress))
            {
                if (!File.Exists(redatiumAbiPath))
                {
                    _logger.LogWarning("RedatiumRegistry ABI file not found. User registration polling will be disabled.");
                }
                else
                {
                    var registrationAbi = await File.ReadAllTextAsync(redatiumAbiPath);
                    _registrationContract = _web3.Eth.GetContract(registrationAbi, _blockchainSettings.RegistryContractAddress);
                    _registrationEvent = _registrationContract.GetEvent<RedatiumStoredEvent>();
                    _logger.LogInformation("Registration contract initialized at {Address} for user registration polling",
                        _blockchainSettings.RegistryContractAddress);
                }
            }
            else
            {
                _logger.LogInformation("RegistryContractAddress not configured. User registration polling will be disabled.");
            }

            // Load transaction contract (separate address for transaction-started events)
            if (!string.IsNullOrWhiteSpace(_blockchainSettings.TransactionContractAddress))
            {
                if (!File.Exists(redatiumAbiPath))
                {
                    _logger.LogWarning("RedatiumRegistry ABI file not found. Transaction polling will be disabled.");
                }
                else
                {
                    var transactionAbi = await File.ReadAllTextAsync(redatiumAbiPath);
                    _transactionContract = _web3.Eth.GetContract(transactionAbi, _blockchainSettings.TransactionContractAddress);
                    _transactionEvent = _transactionContract.GetEvent<RedatiumStoredEvent>();
                    _logger.LogInformation("Transaction contract initialized at {Address} for transaction-started polling",
                        _blockchainSettings.TransactionContractAddress);
                }
            }
            else
            {
                _logger.LogInformation("TransactionContractAddress not configured. Transaction polling will be disabled.");
            }

            // Load DataTransferAdjudicator contract (replaces old StateChannelAdjudicator)
            if (!string.IsNullOrEmpty(_blockchainSettings.DataTransferAdjudicatorAddress) &&
                _blockchainSettings.DataTransferAdjudicatorAddress != "0x0000000000000000000000000000000000000000")
            {
                var adjudicatorAbiPath = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "Entities", "Blockchain", "DataTransferAdjudicator.abi.json");
                if (!File.Exists(adjudicatorAbiPath))
                {
                    _logger.LogWarning("DataTransferAdjudicator ABI file not found at: {AbiPath}. State channel event polling will be disabled.", adjudicatorAbiPath);
                }
                else
                {
                    var adjudicatorAbi = await File.ReadAllTextAsync(adjudicatorAbiPath);
                    var adjudicatorContract = _web3.Eth.GetContract(adjudicatorAbi, _blockchainSettings.DataTransferAdjudicatorAddress);
                    _channelFundedEvent = adjudicatorContract.GetEvent<ChannelFundedEvent>();
                    _challengePlayedEvent = adjudicatorContract.GetEvent<ChallengePlayedEvent>();
                    _challengeRefutedEvent = adjudicatorContract.GetEvent<ChallengeRefutedEvent>();
                    _challengeRespondedEvent = adjudicatorContract.GetEvent<ChallengeRespondedEvent>();
                    _channelConcludedEvent = adjudicatorContract.GetEvent<ChannelConcludedEvent>();
                    _fundsWithdrawnEvent = adjudicatorContract.GetEvent<FundsWithdrawnEvent>();
                    _logger.LogInformation("DataTransferAdjudicator contract initialized at {Address}",
                        _blockchainSettings.DataTransferAdjudicatorAddress);
                }
            }
            else
            {
                _logger.LogInformation("DataTransferAdjudicatorAddress not configured. State channel event polling will be disabled.");
            }

            // Test connection
            var blockNumber = await _web3.Eth.Blocks.GetBlockNumber.SendRequestAsync();
            _logger.LogInformation("Connected to blockchain. Current block: {BlockNumber}", blockNumber.Value);

            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to initialize blockchain connection");
            return false;
        }
    }

    /// <summary>
    /// Initialize WebSocket connection for real-time event subscriptions
    /// </summary>
    private async Task<bool> InitializeWebSocketConnectionAsync()
    {
        try
        {
            // Check if WebSocket is enabled and configured
            if (!_blockchainSettings.EnableWebSocket)
            {
                _logger.LogInformation("WebSocket is disabled in configuration");
                return false;
            }

            if (string.IsNullOrWhiteSpace(_blockchainSettings.WebSocketRpcUrl))
            {
                _logger.LogWarning("WebSocket RPC URL is not configured. Falling back to HTTP polling.");
                return false;
            }

            _logger.LogInformation("Attempting to initialize WebSocket connection to {WebSocketUrl}...", _blockchainSettings.WebSocketRpcUrl);

            // Create streaming WebSocket client for subscriptions
            _webSocketClient = new StreamingWebSocketClient(_blockchainSettings.WebSocketRpcUrl);

            // Start the WebSocket connection before using it
            await _webSocketClient.StartAsync();
            _logger.LogInformation("WebSocket connection started and ready for subscriptions");

            _useWebSocket = true;
            _webSocketReconnectAttempts = 0;

            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to initialize WebSocket connection. Will use HTTP polling instead.");
            _useWebSocket = false;
            return false;
        }
    }

    /// <summary>
    /// Poll for new events and process them
    /// </summary>
    private async Task PollForEventsAsync(CancellationToken cancellationToken)
    {
        if (_web3 == null || _contract == null || _dataTransactionEvent == null)
        {
            _logger.LogWarning("Blockchain connection not initialized. Skipping poll.");
            return;
        }

        // Reset request counter at start of cycle
        _requestCount = 0;
        _logger.LogInformation("========== Starting polling cycle - Request count: {RequestCount} ==========", _requestCount);

        try
        {
            // Get current block number
            var currentBlockNumber = await _web3.Eth.Blocks.GetBlockNumber.SendRequestAsync();
            _requestCount++; // Track this RPC call
            var currentBlock = (long)currentBlockNumber.Value;
            _logger.LogDebug("Got current block: {CurrentBlock} (Requests: {RequestCount})", currentBlock, _requestCount);

            // Apply confirmation depth - only process blocks with required confirmations
            var confirmedBlock = currentBlock - _blockchainSettings.RequiredConfirmations;

            // Check if main data_transactions tracker is caught up
            // Note: don't return early — other contract types (state_channel, etc.) may still need to catch up
            var mainCaughtUp = _lastProcessedBlock >= confirmedBlock;

            if (!mainCaughtUp)
            {
            // Fast-forward if massively behind — skip millions of old empty blocks
            var blocksBehindTotal = confirmedBlock - _lastProcessedBlock;
            if (_blockchainSettings.FastForwardThreshold > 0 && blocksBehindTotal > _blockchainSettings.FastForwardThreshold)
            {
                var jumpTo = confirmedBlock - _blockchainSettings.FastForwardBuffer;
                _logger.LogWarning(
                    "Fast-forwarding: behind by {BlocksBehind} blocks (threshold: {Threshold}). " +
                    "Jumping from block {FromBlock} to {JumpTo} (buffer: {Buffer} blocks from head)",
                    blocksBehindTotal, _blockchainSettings.FastForwardThreshold,
                    _lastProcessedBlock, jumpTo, _blockchainSettings.FastForwardBuffer
                );
                _lastProcessedBlock = jumpTo;
                await UpdateSyncStateAsync("data_transactions", jumpTo, jumpTo);
            }

            // Apply catchup limit to prevent overwhelming the system after long downtime
            var catchupLimit = _lastProcessedBlock + _blockchainSettings.MaxCatchupBlocks;
            var toBlock = Math.Min(confirmedBlock, catchupLimit);

            if (toBlock < confirmedBlock)
            {
                _logger.LogWarning(
                    "Applying catchup limit: processing up to block {ToBlock} instead of {ConfirmedBlock} " +
                    "(behind by {BlocksBehind} blocks, limit is {CatchupLimit})",
                    toBlock, confirmedBlock, confirmedBlock - _lastProcessedBlock, _blockchainSettings.MaxCatchupBlocks
                );
            }

            _logger.LogInformation("Polling for events from block {FromBlock} to {ToBlock} (current: {CurrentBlock}, confirmed: {ConfirmedBlock})",
                _lastProcessedBlock + 1, toBlock, currentBlock, confirmedBlock);

            // Query events in batches to avoid RPC limits
            var fromBlock = _lastProcessedBlock + 1;
            var allEvents = new List<EventLog<DataTransactionRecordedEvent>>();

            while (fromBlock <= toBlock)
            {
                var batchToBlock = Math.Min(fromBlock + _blockchainSettings.BatchSize - 1, toBlock);

                try
                {
                    var filter = _dataTransactionEvent.CreateFilterInput(
                        new BlockParameter((ulong)fromBlock),
                        new BlockParameter((ulong)batchToBlock)
                    );

                    var events = await _dataTransactionEvent.GetAllChangesAsync(filter);
                    _requestCount++; // Track this RPC call (eth_getLogs)
                    allEvents.AddRange(events);

                    _logger.LogDebug("Found {EventCount} events in blocks {FromBlock}-{ToBlock} (Requests: {RequestCount})",
                        events.Count, fromBlock, batchToBlock, _requestCount);
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "Failed to query events for blocks {FromBlock}-{ToBlock}. Continuing...",
                        fromBlock, batchToBlock);
                }

                fromBlock = batchToBlock + 1;

                // Delay to avoid rate limiting (1 second between batches)
                if (fromBlock <= toBlock)
                {
                    await Task.Delay(1000, cancellationToken);
                }
            }

            // Process each DataTransactionRecorded event
            _logger.LogInformation("Processing {EventCount} DataTransactionRecorded events (Requests so far: {RequestCount})", allEvents.Count, _requestCount);

            bool anyProcessingFailed = false;
            foreach (var evt in allEvents)
            {
                try
                {
                    await ProcessEventAsync(evt);
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Error processing DataTransactionRecorded event from transaction {TxHash}",
                        evt.Log.TransactionHash);
                    anyProcessingFailed = true;
                }
            }

            // Query and process RedatiumStored events for data requests
            if (_redatiumStoredEvent != null)
            {
                // Add delay before polling next contract to spread API requests
                if (_blockchainSettings.ContractPollingDelayMs > 0)
                {
                    _logger.LogDebug("Waiting {DelayMs}ms before polling data requests...", _blockchainSettings.ContractPollingDelayMs);
                    await Task.Delay(_blockchainSettings.ContractPollingDelayMs, cancellationToken);
                }

                try
                {
                    await PollForDataRequestEventsAsync(_lastProcessedBlock + 1, toBlock, cancellationToken);
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Error during data request polling");
                    anyProcessingFailed = true;
                }
            }

            // Handle block update based on success/failure and threshold
            if (anyProcessingFailed)
            {
                var blocksBehind = toBlock - _lastProcessedBlock;
                if (blocksBehind > _blockchainSettings.MaxBlockRetryThreshold)
                {
                    _logger.LogWarning(
                        "Event processing failed, but blocks behind ({BlocksBehind}) exceeds retry threshold ({Threshold}). " +
                        "Skipping blocks {FromBlock}-{ToBlock} to avoid being stuck on old failures.",
                        blocksBehind, _blockchainSettings.MaxBlockRetryThreshold, _lastProcessedBlock + 1, toBlock
                    );
                    _lastProcessedBlock = toBlock; // Skip old failed blocks
                    _logger.LogInformation("Updated last processed block to {BlockNumber} (skipped due to threshold)", _lastProcessedBlock);
                }
                else
                {
                    _logger.LogWarning(
                        "Event processing failed for blocks {FromBlock}-{ToBlock}. Will retry on next poll (blocks behind: {BlocksBehind}, threshold: {Threshold}).",
                        _lastProcessedBlock + 1, toBlock, blocksBehind, _blockchainSettings.MaxBlockRetryThreshold
                    );
                    // DON'T update _lastProcessedBlock - will retry on next poll
                }
            }
            else
            {
                // Successfully processed all events - persist to database
                // LastConfirmedBlock should equal toBlock since we only process confirmed blocks
                var updated = await UpdateSyncStateAsync("data_transactions", toBlock, toBlock);
                if (updated)
                {
                    _lastProcessedBlock = toBlock;
                    _logger.LogInformation(
                        "Updated last processed block to {BlockNumber} (current confirmed: {ConfirmedBlock}) and persisted to database",
                        _lastProcessedBlock, confirmedBlock
                    );
                }
                else
                {
                    _logger.LogWarning(
                        "Failed to persist sync state to database for block {BlockNumber}. Will retry on next poll.",
                        toBlock
                    );
                }
            }
            } // end if (!mainCaughtUp)

            // Query and process user registration events from registration contract
            if (_registrationEvent != null)
            {
                // Add delay before polling next contract to spread API requests
                if (_blockchainSettings.ContractPollingDelayMs > 0)
                {
                    _logger.LogDebug("Waiting {DelayMs}ms before polling registrations...", _blockchainSettings.ContractPollingDelayMs);
                    await Task.Delay(_blockchainSettings.ContractPollingDelayMs, cancellationToken);
                }

                // Reuse shared block number from start of polling cycle
                var registrationCurrentBlock = currentBlock;
                var registrationConfirmedBlock = confirmedBlock;
                _logger.LogDebug("Reusing shared block number for registrations: {CurrentBlock} (Requests: {RequestCount})", registrationCurrentBlock, _requestCount);

                // Fast-forward if massively behind
                var regBlocksBehindTotal = registrationConfirmedBlock - _lastProcessedRegistrationBlock;
                if (_blockchainSettings.FastForwardThreshold > 0 && regBlocksBehindTotal > _blockchainSettings.FastForwardThreshold)
                {
                    var regJumpTo = registrationConfirmedBlock - _blockchainSettings.FastForwardBuffer;
                    _logger.LogWarning(
                        "Registration: Fast-forwarding: behind by {BlocksBehind} blocks. " +
                        "Jumping from block {FromBlock} to {JumpTo}",
                        regBlocksBehindTotal, _lastProcessedRegistrationBlock, regJumpTo
                    );
                    _lastProcessedRegistrationBlock = regJumpTo;
                    await UpdateSyncStateAsync("registrations", regJumpTo, regJumpTo);
                }

                // Apply catchup limit
                var registrationCatchupLimit = _lastProcessedRegistrationBlock + _blockchainSettings.MaxCatchupBlocks;
                var registrationToBlock = Math.Min(registrationConfirmedBlock, registrationCatchupLimit);

                if (registrationToBlock < registrationConfirmedBlock)
                {
                    _logger.LogWarning(
                        "Registration: Applying catchup limit: processing up to block {ToBlock} instead of {ConfirmedBlock} " +
                        "(behind by {BlocksBehind} blocks, limit is {CatchupLimit})",
                        registrationToBlock, registrationConfirmedBlock, registrationConfirmedBlock - _lastProcessedRegistrationBlock, _blockchainSettings.MaxCatchupBlocks
                    );
                }

                if (_lastProcessedRegistrationBlock < registrationToBlock)
                {
                    bool registrationFailed = false;
                    try
                    {
                        await PollForUserRegistrationEventsAsync(_lastProcessedRegistrationBlock + 1, registrationToBlock, cancellationToken);
                    }
                    catch (Exception ex)
                    {
                        _logger.LogError(ex, "Error during registration polling");
                        registrationFailed = true;
                    }

                    // Handle registration block update with threshold logic
                    if (registrationFailed)
                    {
                        var regBlocksBehind = registrationToBlock - _lastProcessedRegistrationBlock;
                        if (regBlocksBehind > _blockchainSettings.MaxBlockRetryThreshold)
                        {
                            _logger.LogWarning(
                                "Registration processing failed, but blocks behind ({BlocksBehind}) exceeds threshold ({Threshold}). " +
                                "Skipping blocks {FromBlock}-{ToBlock}.",
                                regBlocksBehind, _blockchainSettings.MaxBlockRetryThreshold,
                                _lastProcessedRegistrationBlock + 1, registrationToBlock
                            );
                            _lastProcessedRegistrationBlock = registrationToBlock;
                            _logger.LogInformation("Updated last processed registration block to {BlockNumber} (skipped due to threshold)", _lastProcessedRegistrationBlock);
                        }
                        else
                        {
                            _logger.LogWarning(
                                "Registration processing failed for blocks {FromBlock}-{ToBlock}. Will retry on next poll (blocks behind: {BlocksBehind}, threshold: {Threshold}).",
                                _lastProcessedRegistrationBlock + 1, registrationToBlock, regBlocksBehind, _blockchainSettings.MaxBlockRetryThreshold
                            );
                            // DON'T update _lastProcessedRegistrationBlock - will retry
                        }
                    }
                    else
                    {
                        // Successfully processed registration events - persist to database
                        // LastConfirmedBlock should equal registrationToBlock since we only process confirmed blocks
                        var regUpdated = await UpdateSyncStateAsync("registrations", registrationToBlock, registrationToBlock);
                        if (regUpdated)
                        {
                            _lastProcessedRegistrationBlock = registrationToBlock;
                            _logger.LogInformation(
                                "Updated last processed registration block to {BlockNumber} and persisted to database",
                                _lastProcessedRegistrationBlock
                            );
                        }
                        else
                        {
                            _logger.LogWarning(
                                "Failed to persist registration sync state to database for block {BlockNumber}. Will retry on next poll.",
                                registrationToBlock
                            );
                        }
                    }
                }
            }

            // Query and process transaction-started events from transaction contract
            if (_transactionEvent != null)
            {
                // Add delay before polling next contract to spread API requests
                if (_blockchainSettings.ContractPollingDelayMs > 0)
                {
                    _logger.LogDebug("Waiting {DelayMs}ms before polling transaction-started...", _blockchainSettings.ContractPollingDelayMs);
                    await Task.Delay(_blockchainSettings.ContractPollingDelayMs, cancellationToken);
                }

                // Reuse shared block number from start of polling cycle
                var transactionCurrentBlock = currentBlock;
                var transactionConfirmedBlock = confirmedBlock;
                _logger.LogDebug("Reusing shared block number for transactions: {CurrentBlock} (Requests: {RequestCount})", transactionCurrentBlock, _requestCount);

                // Fast-forward if massively behind
                var txBlocksBehindTotal = transactionConfirmedBlock - _lastProcessedTransactionBlock;
                if (_blockchainSettings.FastForwardThreshold > 0 && txBlocksBehindTotal > _blockchainSettings.FastForwardThreshold)
                {
                    var txJumpTo = transactionConfirmedBlock - _blockchainSettings.FastForwardBuffer;
                    _logger.LogWarning(
                        "Transaction-started: Fast-forwarding: behind by {BlocksBehind} blocks. " +
                        "Jumping from block {FromBlock} to {JumpTo}",
                        txBlocksBehindTotal, _lastProcessedTransactionBlock, txJumpTo
                    );
                    _lastProcessedTransactionBlock = txJumpTo;
                    await UpdateSyncStateAsync("transactions_started", txJumpTo, txJumpTo);
                }

                // Apply catchup limit
                var transactionCatchupLimit = _lastProcessedTransactionBlock + _blockchainSettings.MaxCatchupBlocks;
                var transactionToBlock = Math.Min(transactionConfirmedBlock, transactionCatchupLimit);

                if (transactionToBlock < transactionConfirmedBlock)
                {
                    _logger.LogWarning(
                        "Transaction-started: Applying catchup limit: processing up to block {ToBlock} instead of {ConfirmedBlock} " +
                        "(behind by {BlocksBehind} blocks, limit is {CatchupLimit})",
                        transactionToBlock, transactionConfirmedBlock, transactionConfirmedBlock - _lastProcessedTransactionBlock, _blockchainSettings.MaxCatchupBlocks
                    );
                }

                if (_lastProcessedTransactionBlock < transactionToBlock)
                {
                    bool transactionFailed = false;
                    try
                    {
                        await PollForTransactionStartedEventsAsync(_lastProcessedTransactionBlock + 1, transactionToBlock, cancellationToken);
                    }
                    catch (Exception ex)
                    {
                        _logger.LogError(ex, "Error during transaction-started polling");
                        transactionFailed = true;
                    }

                    // Handle transaction block update with threshold logic
                    if (transactionFailed)
                    {
                        var txBlocksBehind = transactionToBlock - _lastProcessedTransactionBlock;
                        if (txBlocksBehind > _blockchainSettings.MaxBlockRetryThreshold)
                        {
                            _logger.LogWarning(
                                "Transaction-started processing failed, but blocks behind ({BlocksBehind}) exceeds threshold ({Threshold}). " +
                                "Skipping blocks {FromBlock}-{ToBlock}.",
                                txBlocksBehind, _blockchainSettings.MaxBlockRetryThreshold,
                                _lastProcessedTransactionBlock + 1, transactionToBlock
                            );
                            _lastProcessedTransactionBlock = transactionToBlock;
                            _logger.LogInformation("Updated last processed transaction block to {BlockNumber} (skipped due to threshold)", _lastProcessedTransactionBlock);
                        }
                        else
                        {
                            _logger.LogWarning(
                                "Transaction-started processing failed for blocks {FromBlock}-{ToBlock}. Will retry on next poll (blocks behind: {BlocksBehind}, threshold: {Threshold}).",
                                _lastProcessedTransactionBlock + 1, transactionToBlock, txBlocksBehind, _blockchainSettings.MaxBlockRetryThreshold
                            );
                            // DON'T update _lastProcessedTransactionBlock - will retry
                        }
                    }
                    else
                    {
                        // Successfully processed transaction-started events - persist to database
                        // LastConfirmedBlock should equal transactionToBlock since we only process confirmed blocks
                        var txUpdated = await UpdateSyncStateAsync("transactions_started", transactionToBlock, transactionToBlock);
                        if (txUpdated)
                        {
                            _lastProcessedTransactionBlock = transactionToBlock;
                            _logger.LogInformation(
                                "Updated last processed transaction block to {BlockNumber} and persisted to database",
                                _lastProcessedTransactionBlock
                            );
                        }
                        else
                        {
                            _logger.LogWarning(
                                "Failed to persist transaction-started sync state to database for block {BlockNumber}. Will retry on next poll.",
                                transactionToBlock
                            );
                        }
                    }
                }
            }

            // === STATE CHANNEL EVENTS (DataTransferAdjudicator) ===
            if (_channelFundedEvent != null)
            {
                // Add delay between contract polling to spread API requests
                await Task.Delay(_blockchainSettings.ContractPollingDelayMs, cancellationToken);

                var scConfirmedBlock = confirmedBlock;

                // Fast-forward if massively behind
                var scBlocksBehindTotal = scConfirmedBlock - _lastProcessedStateChannelBlock;
                if (_blockchainSettings.FastForwardThreshold > 0 && scBlocksBehindTotal > _blockchainSettings.FastForwardThreshold)
                {
                    var scJumpTo = scConfirmedBlock - _blockchainSettings.FastForwardBuffer;
                    _logger.LogWarning(
                        "StateChannel: Fast-forwarding: behind by {BlocksBehind} blocks. Jumping from block {FromBlock} to {JumpTo}",
                        scBlocksBehindTotal, _lastProcessedStateChannelBlock, scJumpTo
                    );
                    _lastProcessedStateChannelBlock = scJumpTo;
                    await UpdateSyncStateAsync("state_channel", scJumpTo, scJumpTo);
                }

                // Apply catchup limit
                var scCatchupLimit = _lastProcessedStateChannelBlock + _blockchainSettings.MaxCatchupBlocks;
                var scToBlock = Math.Min(scConfirmedBlock, scCatchupLimit);

                if (_lastProcessedStateChannelBlock < scToBlock)
                {
                    bool scFailed = false;
                    try
                    {
                        await PollForStateChannelEventsAsync(_lastProcessedStateChannelBlock + 1, scToBlock, cancellationToken);
                    }
                    catch (Exception ex)
                    {
                        _logger.LogError(ex, "Error during state channel event polling");
                        scFailed = true;
                    }

                    if (scFailed)
                    {
                        var scBlocksBehind = scToBlock - _lastProcessedStateChannelBlock;
                        if (scBlocksBehind > _blockchainSettings.MaxBlockRetryThreshold)
                        {
                            _logger.LogWarning(
                                "StateChannel processing failed, blocks behind ({BlocksBehind}) exceeds threshold. Skipping blocks.",
                                scBlocksBehind
                            );
                            _lastProcessedStateChannelBlock = scToBlock;
                        }
                    }
                    else
                    {
                        var scUpdated = await UpdateSyncStateAsync("state_channel", scToBlock, scToBlock);
                        if (scUpdated)
                        {
                            _lastProcessedStateChannelBlock = scToBlock;
                            _logger.LogInformation("Updated last processed state channel block to {BlockNumber}", _lastProcessedStateChannelBlock);
                        }
                    }
                }
            }

            // Log successful completion of polling cycle
            _logger.LogInformation("========== Polling cycle complete - Total requests: {RequestCount} ==========", _requestCount);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error during event polling (Requests made: {RequestCount})", _requestCount);
            _logger.LogInformation("========== Polling cycle complete with errors - Total requests: {RequestCount} ==========", _requestCount);
        }
    }

    /// <summary>
    /// Process a single DataTransactionRecorded event and update database
    /// </summary>
    private async Task ProcessEventAsync(EventLog<DataTransactionRecordedEvent> evt)
    {
        try
        {
            var eventData = evt.Event;
            var txHash = evt.Log.TransactionHash;
            var blockNumber = (long)evt.Log.BlockNumber.Value;

            // Convert bytes32 transactionId to Guid
            // Take first 16 bytes of the 32-byte array
            var transactionIdBytes = eventData.TransactionId.Take(16).ToArray();
            var transactionId = new Guid(transactionIdBytes);

            _logger.LogInformation(
                "Processing blockchain event: TransactionId={TransactionId}, TxHash={TxHash}, Block={Block}, Buyer={Buyer}, Seller={Seller}",
                transactionId, txHash, blockNumber, eventData.Buyer, eventData.Seller
            );

            // Update database
            using var connection = new NpgsqlConnection(_connectionString);

            // Find transaction by ID
            var transaction = await connection.QueryFirstOrDefaultAsync<DataTransaction>(
                @"SELECT * FROM ""DataTransactions"" WHERE ""Id"" = @Id",
                new { Id = transactionId }
            );

            if (transaction == null)
            {
                _logger.LogWarning(
                    "Transaction {TransactionId} not found in database. Event from blockchain will be skipped.",
                    transactionId
                );
                return;
            }

            // Check if already processed
            if (!string.IsNullOrEmpty(transaction.BlockchainTx))
            {
                _logger.LogDebug(
                    "Transaction {TransactionId} already has blockchain tx {ExistingTxHash}. Skipping.",
                    transactionId, transaction.BlockchainTx
                );
                return;
            }

            // Update transaction with blockchain data
            var updateSql = @"
                UPDATE ""DataTransactions""
                SET
                    ""BlockchainTx"" = @BlockchainTx,
                    ""Status"" = @Status,
                    ""Changed"" = @Changed
                WHERE ""Id"" = @Id";

            await connection.ExecuteAsync(updateSql, new
            {
                Id = transactionId,
                BlockchainTx = txHash,
                Status = "blockchain_confirmed",
                Changed = DateTime.UtcNow
            });

            _logger.LogInformation(
                "Successfully updated transaction {TransactionId} with blockchain tx {TxHash}",
                transactionId, txHash
            );
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to process event from transaction {TxHash}", evt.Log.TransactionHash);
            throw;
        }
    }

    /// <summary>
    /// Poll for RedatiumStored events and process data requests
    /// </summary>
    private async Task PollForDataRequestEventsAsync(long fromBlock, long toBlock, CancellationToken cancellationToken)
    {
        var allEvents = new List<EventLog<RedatiumStoredEvent>>();

        // Query events in batches
        var currentFrom = fromBlock;
        while (currentFrom <= toBlock)
        {
            var batchToBlock = Math.Min(currentFrom + _blockchainSettings.BatchSize - 1, toBlock);

            try
            {
                var filter = _redatiumStoredEvent!.CreateFilterInput(
                    new BlockParameter((ulong)currentFrom),
                    new BlockParameter((ulong)batchToBlock)
                );

                var events = await _redatiumStoredEvent.GetAllChangesAsync(filter);
                _requestCount++; // Track this RPC call (eth_getLogs)
                allEvents.AddRange(events);

                _logger.LogDebug("Found {EventCount} RedatiumStored events in blocks {FromBlock}-{ToBlock} (Requests: {RequestCount})",
                    events.Count, currentFrom, batchToBlock, _requestCount);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to query RedatiumStored events for blocks {FromBlock}-{ToBlock}",
                    currentFrom, batchToBlock);
            }

            currentFrom = batchToBlock + 1;

            // Delay to avoid rate limiting (1 second between batches)
            if (currentFrom <= toBlock)
            {
                await Task.Delay(1000, cancellationToken);
            }
        }

        // Process each event - try all event processors (each will check type and process if it matches)
        _logger.LogInformation("Processing {EventCount} RedatiumStored events (Requests: {RequestCount})", allEvents.Count, _requestCount);

        bool anyFailed = false;
        foreach (var evt in allEvents)
        {
            try
            {
                // Try processing as data-request-ask event
                await ProcessDataRequestEventAsync(evt);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error processing RedatiumStored event as data-request-ask from transaction {TxHash}",
                    evt.Log.TransactionHash);
                anyFailed = true;
            }

            try
            {
                // Try processing as data-sharing-submit event
                await ProcessDataSharingSubmitEventAsync(evt);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error processing RedatiumStored event as data-sharing-submit from transaction {TxHash}",
                    evt.Log.TransactionHash);
                anyFailed = true;
            }

            try
            {
                // Try processing as data-sharing-delete event
                await ProcessDataSharingDeleteEventAsync(evt);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error processing RedatiumStored event as data-sharing-delete from transaction {TxHash}",
                    evt.Log.TransactionHash);
                anyFailed = true;
            }

            try
            {
                // Try processing as data-approve-accepted event
                await ProcessDataRequestAcceptAsync(evt);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error processing RedatiumStored event as data-approve-accepted from transaction {TxHash}",
                    evt.Log.TransactionHash);
                anyFailed = true;
            }

            try
            {
                // Try processing as data-approve-rejected (decline) event
                await ProcessDataRequestDeclineAsync(evt);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error processing RedatiumStored event as data-approve-rejected from transaction {TxHash}",
                    evt.Log.TransactionHash);
                anyFailed = true;
            }
        }

        if (anyFailed)
        {
            throw new Exception("One or more RedatiumStored events failed to process");
        }
    }

    /// <summary>
    /// Process a single RedatiumStored event for data sharing requests
    /// </summary>
    private async Task ProcessDataRequestEventAsync(EventLog<RedatiumStoredEvent> evt)
    {
        try
        {
            var eventData = evt.Event;
            var txHash = evt.Log.TransactionHash;
            var blockNumber = (long)evt.Log.BlockNumber.Value;

            // Parse JSON data
            DataRequestJson? dataRequest;
            try
            {
                dataRequest = JsonSerializer.Deserialize<DataRequestJson>(eventData.JsonData);
                if (dataRequest == null)
                {
                    _logger.LogWarning("Failed to deserialize JSON data from event {TxHash}", txHash);
                    return;
                }
            }
            catch (JsonException ex)
            {
                _logger.LogWarning(ex, "Invalid JSON in RedatiumStored event {TxHash}: {Json}",
                    txHash, eventData.JsonData);
                return;
            }

            // Only process data-request-ask type
            if (dataRequest.Type != "data-request-ask")
            {
                _logger.LogDebug("Skipping RedatiumStored event {TxHash} with type {Type}",
                    txHash, dataRequest.Type);
                return;
            }

            _logger.LogInformation(
                "Processing data request from blockchain: TxHash={TxHash}, Block={Block}, Requestor={Requestor}, DatasetCount={Count}",
                txHash, blockNumber, dataRequest.RequestorId, dataRequest.DatasetCount
            );

            // Lookup user ID by wallet address
            var userId = await GetUserIdByWalletAddressAsync(dataRequest.RequestorId);
            if (userId == null)
            {
                _logger.LogWarning(
                    "Wallet address {WalletAddress} not found in UserWallets table. Skipping data request from {TxHash}",
                    dataRequest.RequestorId, txHash
                );
                return;
            }

            _logger.LogInformation("Mapped wallet {WalletAddress} to UserId {UserId}",
                dataRequest.RequestorId, userId.Value);

            // Convert Unix timestamp to DateTime
            var created = DateTimeOffset.FromUnixTimeSeconds(dataRequest.Timestamp).UtcDateTime;

            // Create DataSharingRequest for each dataset
            using var connection = new NpgsqlConnection(_connectionString);
            int createdCount = 0;

            foreach (var dataset in dataRequest.Datasets)
            {
                try
                {
                    // Validate dataset fields
                    if (!Guid.TryParse(dataset.DatasetId, out var datasetId))
                    {
                        _logger.LogWarning("Invalid DatasetId format: {DatasetId}. Skipping.", dataset.DatasetId);
                        continue;
                    }

                    if (!Guid.TryParse(dataset.OwnerId, out var ownerId))
                    {
                        _logger.LogWarning("Invalid OwnerId format: {OwnerId}. Skipping.", dataset.OwnerId);
                        continue;
                    }

                    // Check if DataSharingRequest already exists (duplicate check)
                    var existingSql = @"
                        SELECT COUNT(*)
                        FROM ""DataSharingRequests""
                        WHERE ""RequestorId"" = @RequestorId
                          AND ""DatasetId"" = @DatasetId
                          AND ""OwnerId"" = @OwnerId
                          AND ""Created"" = @Created";

                    var exists = await connection.ExecuteScalarAsync<int>(existingSql, new
                    {
                        RequestorId = userId.Value,
                        DatasetId = datasetId,
                        OwnerId = ownerId,
                        Created = created
                    });

                    if (exists > 0)
                    {
                        _logger.LogInformation(
                            "DataSharingRequest already exists for Requestor={RequestorId}, Dataset={DatasetId}, Owner={OwnerId}, Created={Created}. " +
                            "Skipping duplicate from blockchain tx {TxHash}",
                            userId.Value, datasetId, ownerId, created, txHash
                        );
                        continue;
                    }

                    // Insert DataSharingRequest
                    var insertSql = @"
                        INSERT INTO ""DataSharingRequests""
                        (""Id"", ""RequestorId"", ""OwnerId"", ""DatasetId"", ""Status"", ""Purpose"", ""Created"", ""Changed"")
                        VALUES
                        (@Id, @RequestorId, @OwnerId, @DatasetId, @Status, @Purpose, @Created, @Changed)";

                    await connection.ExecuteAsync(insertSql, new
                    {
                        Id = Guid.NewGuid(),
                        RequestorId = userId.Value,
                        OwnerId = ownerId,
                        DatasetId = datasetId,
                        Status = "pending",
                        Purpose = (string?)null,
                        Created = created,
                        Changed = (DateTime?)null
                    });

                    createdCount++;

                    _logger.LogInformation(
                        "Created DataSharingRequest for dataset {DatasetId} ({DatasetName}) from blockchain event {TxHash}",
                        datasetId, dataset.Name, txHash
                    );
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Failed to create DataSharingRequest for dataset {DatasetId}", dataset.DatasetId);
                }
            }

            _logger.LogInformation(
                "Successfully created {Count} DataSharingRequest record(s) from blockchain event {TxHash}",
                createdCount, txHash
            );
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to process RedatiumStored event from transaction {TxHash}", evt.Log.TransactionHash);
            throw;
        }
    }

    /// <summary>
    /// Lookup User ID by wallet address from UserWallets table
    /// </summary>
    private async Task<Guid?> GetUserIdByWalletAddressAsync(string walletAddress)
    {
        try
        {
            using var connection = new NpgsqlConnection(_connectionString);
            var sql = @"SELECT ""UserId"" FROM ""UserWallets""
                        WHERE LOWER(""WalletAddress"") = LOWER(@WalletAddress)";
            return await connection.QueryFirstOrDefaultAsync<Guid?>(sql, new { WalletAddress = walletAddress });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error looking up UserId for wallet address {WalletAddress}", walletAddress);
            return null;
        }
    }

    /// <summary>
    /// Poll for user registration events from the registration contract
    /// </summary>
    private async Task PollForUserRegistrationEventsAsync(long fromBlock, long toBlock, CancellationToken cancellationToken)
    {
        var allEvents = new List<EventLog<RedatiumStoredEvent>>();

        // Query events in batches
        var currentFrom = fromBlock;
        while (currentFrom <= toBlock)
        {
            var batchToBlock = Math.Min(currentFrom + _blockchainSettings.BatchSize - 1, toBlock);

            try
            {
                var filter = _registrationEvent!.CreateFilterInput(
                    new BlockParameter((ulong)currentFrom),
                    new BlockParameter((ulong)batchToBlock)
                );

                var events = await _registrationEvent.GetAllChangesAsync(filter);
                _requestCount++; // Track this RPC call (eth_getLogs)
                allEvents.AddRange(events);

                _logger.LogDebug("Found {EventCount} registration events in blocks {FromBlock}-{ToBlock} (Requests: {RequestCount})",
                    events.Count, currentFrom, batchToBlock, _requestCount);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to query registration events for blocks {FromBlock}-{ToBlock}",
                    currentFrom, batchToBlock);
            }

            currentFrom = batchToBlock + 1;

            // Delay to avoid rate limiting (1 second between batches)
            if (currentFrom <= toBlock)
            {
                await Task.Delay(1000, cancellationToken);
            }
        }

        // Process each event
        _logger.LogInformation("Processing {EventCount} registration events (Requests: {RequestCount})", allEvents.Count, _requestCount);

        bool anyFailed = false;
        foreach (var evt in allEvents)
        {
            try
            {
                await ProcessUserRegistrationEventAsync(evt);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error processing registration event from transaction {TxHash}",
                    evt.Log.TransactionHash);
                anyFailed = true;
            }
        }

        if (anyFailed)
        {
            throw new Exception("One or more registration events failed to process");
        }
    }

    /// <summary>
    /// Process a single user registration event
    /// </summary>
    private async Task ProcessUserRegistrationEventAsync(EventLog<RedatiumStoredEvent> evt)
    {
        try
        {
            var eventData = evt.Event;
            var txHash = evt.Log.TransactionHash;
            var blockNumber = (long)evt.Log.BlockNumber.Value;

            // Parse JSON data
            UserRegistrationJson? registration;
            try
            {
                registration = JsonSerializer.Deserialize<UserRegistrationJson>(eventData.JsonData);
                if (registration == null)
                {
                    _logger.LogWarning("Failed to deserialize registration JSON from event {TxHash}", txHash);
                    return;
                }
            }
            catch (JsonException ex)
            {
                _logger.LogWarning(ex, "Invalid JSON in registration event {TxHash}: {Json}",
                    txHash, eventData.JsonData);
                return;
            }

            // Only process "register" type events
            if (registration.Type != "register")
            {
                _logger.LogDebug("Skipping registration event {TxHash} with type {Type}",
                    txHash, registration.Type);
                return;
            }

            _logger.LogInformation(
                "Processing user registration from blockchain: TxHash={TxHash}, Block={Block}, Address={Address}",
                txHash, blockNumber, registration.Address
            );

            // Check if wallet address already exists (case-insensitive)
            using var connection = new NpgsqlConnection(_connectionString);

            var existingSql = "SELECT COUNT(*) FROM \"UserWallets\" WHERE LOWER(\"WalletAddress\") = LOWER(@WalletAddress)";
            var exists = await connection.ExecuteScalarAsync<int>(existingSql, new { WalletAddress = registration.Address });

            if (exists > 0)
            {
                _logger.LogInformation(
                    "Wallet address {WalletAddress} already exists. Skipping user creation from {TxHash}",
                    registration.Address, txHash
                );
                return;
            }

            // Create new User with wallet address as username
            var userId = Guid.NewGuid();
            var created = DateTimeOffset.FromUnixTimeSeconds(registration.Timestamp).UtcDateTime;

            var insertUserSql = @"
                INSERT INTO ""Users"" (""Id"", ""Username"", ""Email"", ""PasswordHash"", ""Status"", ""Created"", ""Changed"")
                VALUES (@Id, @Username, @Email, @PasswordHash, @Status, @Created, @Changed)";

            await connection.ExecuteAsync(insertUserSql, new
            {
                Id = userId,
                Username = registration.Address,
                Email = $"{registration.Address}@blockchain.local",
                PasswordHash = string.Empty,
                Status = true,
                Created = created,
                Changed = (DateTime?)null
            });

            _logger.LogInformation("Created new User {UserId} with username {Username}",
                userId, registration.Address);

            // Create UserWallet
            var walletId = Guid.NewGuid();
            var insertWalletSql = @"
                INSERT INTO ""UserWallets"" (""Id"", ""UserId"", ""WalletAddress"", ""Balance"", ""Created"", ""Changed"")
                VALUES (@Id, @UserId, @WalletAddress, @Balance, @Created, @Changed)";

            await connection.ExecuteAsync(insertWalletSql, new
            {
                Id = walletId,
                UserId = userId,
                WalletAddress = registration.Address.ToLowerInvariant(),
                Balance = 0m,
                Created = created,
                Changed = (DateTime?)null
            });

            _logger.LogInformation(
                "Created UserWallet {WalletId} for User {UserId} with address {WalletAddress} from blockchain tx {TxHash}",
                walletId, userId, registration.Address, txHash
            );

            // Create Profile (required for profile-related API calls)
            var profileId = Guid.NewGuid();
            var insertProfileSql = @"
                INSERT INTO ""Profiles"" (""Id"", ""UserId"", ""DisplayName"", ""Bio"", ""Created"", ""Changed"")
                VALUES (@Id, @UserId, @DisplayName, @Bio, @Created, @Changed)";

            await connection.ExecuteAsync(insertProfileSql, new
            {
                Id = profileId,
                UserId = userId,
                DisplayName = (string?)null,
                Bio = (string?)null,
                Created = created,
                Changed = (DateTime?)null
            });

            // Create PrivacyPreference (required for privacy API calls)
            var privacyId = Guid.NewGuid();
            var insertPrivacySql = @"
                INSERT INTO ""PrivacyPreferences"" (""Id"", ""UserId"", ""Preferences"", ""Created"", ""Changed"")
                VALUES (@Id, @UserId, @Preferences, @Created, @Changed)";

            await connection.ExecuteAsync(insertPrivacySql, new
            {
                Id = privacyId,
                UserId = userId,
                Preferences = "{}",
                Created = created,
                Changed = (DateTime?)null
            });

            // Create InterfacePreference (required for interface API calls)
            var interfaceId = Guid.NewGuid();
            var insertInterfaceSql = @"
                INSERT INTO ""InterfacePreferences"" (""Id"", ""UserId"", ""Preferences"", ""Created"", ""Changed"")
                VALUES (@Id, @UserId, @Preferences, @Created, @Changed)";

            await connection.ExecuteAsync(insertInterfaceSql, new
            {
                Id = interfaceId,
                UserId = userId,
                Preferences = "{}",
                Created = created,
                Changed = (DateTime?)null
            });

            // Notify connected clients via SignalR
            var normalizedAddress = registration.Address.ToLowerInvariant();
            try
            {
                await _hubContext.Clients.Group(normalizedAddress).SendAsync("UserRegistered", new
                {
                    WalletAddress = normalizedAddress,
                    UserId = userId.ToString(),
                    TransactionHash = txHash,
                    BlockNumber = blockNumber,
                    Timestamp = registration.Timestamp
                });

                _logger.LogInformation(
                    "Sent UserRegistered SignalR notification to group {Address}",
                    normalizedAddress
                );
            }
            catch (Exception hubEx)
            {
                _logger.LogWarning(hubEx,
                    "Failed to send SignalR notification for {Address} - user was created but notification failed",
                    normalizedAddress
                );
                // Don't throw — user creation succeeded, notification is best-effort
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to process registration event from transaction {TxHash}", evt.Log.TransactionHash);
            throw;
        }
    }

    /// <summary>
    /// Poll for transaction-started events from the transaction contract
    /// </summary>
    private async Task PollForTransactionStartedEventsAsync(long fromBlock, long toBlock, CancellationToken cancellationToken)
    {
        var allEvents = new List<EventLog<RedatiumStoredEvent>>();

        // Query events in batches
        var currentFrom = fromBlock;
        while (currentFrom <= toBlock)
        {
            var batchToBlock = Math.Min(currentFrom + _blockchainSettings.BatchSize - 1, toBlock);

            try
            {
                var filter = _transactionEvent!.CreateFilterInput(
                    new BlockParameter((ulong)currentFrom),
                    new BlockParameter((ulong)batchToBlock)
                );

                var events = await _transactionEvent.GetAllChangesAsync(filter);
                _requestCount++; // Track this RPC call (eth_getLogs)
                allEvents.AddRange(events);

                _logger.LogDebug("Found {EventCount} transaction-started events in blocks {FromBlock}-{ToBlock} (Requests: {RequestCount})",
                    events.Count, currentFrom, batchToBlock, _requestCount);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to query transaction-started events for blocks {FromBlock}-{ToBlock}",
                    currentFrom, batchToBlock);
            }

            currentFrom = batchToBlock + 1;

            // Delay to avoid rate limiting (1 second between batches)
            if (currentFrom <= toBlock)
            {
                await Task.Delay(1000, cancellationToken);
            }
        }

        // Process each event
        _logger.LogInformation("Processing {EventCount} transaction-started events", allEvents.Count);

        bool anyFailed = false;
        foreach (var evt in allEvents)
        {
            try
            {
                await ProcessTransactionStartedEventAsync(evt);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error processing transaction-started event from transaction {TxHash}",
                    evt.Log.TransactionHash);
                anyFailed = true;
            }
        }

        if (anyFailed)
        {
            throw new Exception("One or more transaction-started events failed to process");
        }
    }

    /// <summary>
    /// Process a single transaction-started event
    /// </summary>
    private async Task ProcessTransactionStartedEventAsync(EventLog<RedatiumStoredEvent> evt)
    {
        try
        {
            var eventData = evt.Event;
            var txHash = evt.Log.TransactionHash;
            var blockNumber = (long)evt.Log.BlockNumber.Value;

            // Parse JSON data
            TransactionStartedJson? transaction;
            try
            {
                transaction = JsonSerializer.Deserialize<TransactionStartedJson>(eventData.JsonData);
                if (transaction == null)
                {
                    _logger.LogWarning("Failed to deserialize transaction-started JSON from event {TxHash}", txHash);
                    return;
                }
            }
            catch (JsonException ex)
            {
                _logger.LogWarning(ex, "Invalid JSON in transaction-started event {TxHash}: {Json}",
                    txHash, eventData.JsonData);
                return;
            }

            // Only process transaction-started type
            if (transaction.Type != "transaction-started")
            {
                _logger.LogDebug("Skipping transaction event {TxHash} with type {Type}",
                    txHash, transaction.Type);
                return;
            }

            _logger.LogInformation(
                "Processing transaction-started from blockchain: TxHash={TxHash}, Block={Block}, RequestId={RequestId}",
                txHash, blockNumber, transaction.RequestId
            );

            // Parse RequestId as GUID
            if (!Guid.TryParse(transaction.RequestId, out var requestId))
            {
                _logger.LogWarning("Invalid RequestId format: {RequestId}. Skipping.", transaction.RequestId);
                return;
            }

            // Parse OwnerId (SellerId) as GUID
            if (!Guid.TryParse(transaction.OwnerId, out var ownerId))
            {
                _logger.LogWarning("Invalid OwnerId format: {OwnerId}. Skipping.", transaction.OwnerId);
                return;
            }

            // Parse DatasetId as GUID
            if (!Guid.TryParse(transaction.DatasetId, out var datasetId))
            {
                _logger.LogWarning("Invalid DatasetId format: {DatasetId}. Skipping.", transaction.DatasetId);
                return;
            }

            // Lookup BuyerId by wallet address (requestorId)
            var buyerId = await GetUserIdByWalletAddressAsync(transaction.RequestorId);
            if (buyerId == null)
            {
                _logger.LogWarning(
                    "Wallet address {WalletAddress} not found in UserWallets table. Skipping transaction-started from {TxHash}",
                    transaction.RequestorId, txHash
                );
                return;
            }

            _logger.LogInformation("Mapped wallet {WalletAddress} to BuyerId {BuyerId}",
                transaction.RequestorId, buyerId.Value);

            // Convert Unix timestamp to DateTime
            var created = DateTimeOffset.FromUnixTimeSeconds(transaction.Timestamp).UtcDateTime;

            // Check if DataTransaction already exists (duplicate check)
            using var connection = new NpgsqlConnection(_connectionString);

            var checkSql = @"
                SELECT ""Status"", ""BlockchainTx""
                FROM ""DataTransactions""
                WHERE ""Id"" = @Id";

            var existingTransaction = await connection.QueryFirstOrDefaultAsync<dynamic>(checkSql, new { Id = requestId });

            if (existingTransaction == null)
            {
                // Create new DataTransaction from blockchain event data
                var insertSql = @"
                    INSERT INTO ""DataTransactions"" (""Id"", ""BuyerId"", ""SellerId"", ""DatasetId"", ""Amount"", ""Status"", ""BlockchainTx"", ""Created"", ""Changed"")
                    VALUES (@Id, @BuyerId, @SellerId, @DatasetId, @Amount, @Status, @BlockchainTx, @Created, @Changed)";

                await connection.ExecuteAsync(insertSql, new
                {
                    Id = requestId,
                    BuyerId = buyerId.Value,
                    SellerId = ownerId,
                    DatasetId = datasetId,
                    Amount = transaction.Price,
                    Status = "blockchain_confirmed",
                    BlockchainTx = txHash,
                    Created = created,
                    Changed = (DateTime?)null
                });

                _logger.LogInformation(
                    "Created new DataTransaction {RequestId} from blockchain event {TxHash} (Buyer={BuyerId}, Seller={SellerId}, Dataset={DatasetId}, Amount={Amount})",
                    requestId, txHash, buyerId.Value, ownerId, datasetId, transaction.Price
                );
            }
            else
            {
                // Check if already marked as blockchain_confirmed
                if (existingTransaction.Status == "blockchain_confirmed")
                {
                    _logger.LogInformation(
                        "DataTransaction {RequestId} already marked as blockchain_confirmed. Skipping duplicate from {TxHash}",
                        requestId, txHash
                    );
                    return;
                }

                // Update DataTransaction status to blockchain_confirmed
                var updateSql = @"
                    UPDATE ""DataTransactions""
                    SET ""Status"" = @Status,
                        ""Changed"" = @Changed
                    WHERE ""Id"" = @Id";

                await connection.ExecuteAsync(updateSql, new
                {
                    Id = requestId,
                    Status = "blockchain_confirmed",
                    Changed = DateTime.UtcNow
                });

                _logger.LogInformation(
                    "Updated DataTransaction {RequestId} to blockchain_confirmed from blockchain tx {TxHash}",
                    requestId, txHash
                );
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to process transaction-started event from transaction {TxHash}", evt.Log.TransactionHash);
            throw;
        }
    }

    /// <summary>
    /// Process a data-sharing-submit event from the blockchain
    /// This creates or updates Datasets and MonetizationSettings from blockchain submissions
    /// </summary>
    private async Task ProcessDataSharingSubmitEventAsync(EventLog<RedatiumStoredEvent> evt)
    {
        try
        {
            var eventData = evt.Event;
            var txHash = evt.Log.TransactionHash;
            var blockNumber = (long)evt.Log.BlockNumber.Value;
            var senderAddress = eventData.Sender; // Transaction sender (dataset owner)

            // Parse JSON data
            DataSharingSubmitJson? dataSharingSubmit;
            try
            {
                dataSharingSubmit = JsonSerializer.Deserialize<DataSharingSubmitJson>(eventData.JsonData);
                if (dataSharingSubmit == null)
                {
                    _logger.LogWarning("Failed to deserialize data-sharing-submit JSON from event {TxHash}", txHash);
                    return;
                }
            }
            catch (JsonException ex)
            {
                _logger.LogWarning(ex, "Invalid JSON in data-sharing-submit event {TxHash}: {Json}",
                    txHash, eventData.JsonData);
                return;
            }

            // Only process data-sharing-submit type
            if (dataSharingSubmit.Type != "data-sharing-submit")
            {
                _logger.LogDebug("Skipping event {TxHash} with type {Type}", txHash, dataSharingSubmit.Type);
                return;
            }

            _logger.LogInformation(
                "Processing data-sharing-submit from blockchain: TxHash={TxHash}, Block={Block}, DataId={DataId}, Bank={BankName}",
                txHash, blockNumber, dataSharingSubmit.DataId, dataSharingSubmit.BankName
            );

            // Map sender wallet address to UserId
            var ownerId = await GetUserIdByWalletAddressAsync(senderAddress);
            if (ownerId == null)
            {
                _logger.LogWarning(
                    "Wallet address {WalletAddress} not found in UserWallets table. Skipping data-sharing-submit from {TxHash} (user not registered)",
                    senderAddress, txHash
                );
                return;
            }

            _logger.LogInformation("Mapped wallet {WalletAddress} to OwnerId {OwnerId}",
                senderAddress, ownerId.Value);

            // Convert Unix timestamp to DateTime
            var created = DateTimeOffset.FromUnixTimeSeconds(dataSharingSubmit.Timestamp).UtcDateTime;

            using var connection = new NpgsqlConnection(_connectionString);

            // Try to find existing Dataset by blockchain dataId in SourceInfo
            var existingDatasetId = await FindDatasetByBlockchainDataIdAsync(connection, dataSharingSubmit.DataId);

            Guid datasetId;
            if (existingDatasetId.HasValue)
            {
                // Update existing Dataset
                datasetId = existingDatasetId.Value;
                await UpdateDatasetFromBlockchainAsync(connection, datasetId, dataSharingSubmit, txHash);

                _logger.LogInformation(
                    "Updated existing Dataset {DatasetId} from blockchain event {TxHash} (DataId={DataId})",
                    datasetId, txHash, dataSharingSubmit.DataId
                );
            }
            else
            {
                // Create new Dataset
                datasetId = Guid.NewGuid();
                await CreateDatasetFromBlockchainAsync(connection, datasetId, ownerId.Value, dataSharingSubmit, txHash, created);

                _logger.LogInformation(
                    "Created new Dataset {DatasetId} from blockchain event {TxHash} (Owner={OwnerId}, DataId={DataId}, Bank={BankName})",
                    datasetId, txHash, ownerId.Value, dataSharingSubmit.DataId, dataSharingSubmit.BankName
                );
            }

            // Handle monetization settings if enabled
            if (dataSharingSubmit.Monetization?.Enabled == true)
            {
                await UpsertMonetizationSettingsAsync(
                    connection,
                    datasetId,
                    ownerId.Value,
                    dataSharingSubmit.Monetization
                );

                _logger.LogInformation(
                    "Synced MonetizationSettings for Dataset {DatasetId} (Price={Price}, Type={Type})",
                    datasetId, dataSharingSubmit.Monetization.Price, dataSharingSubmit.Monetization.Type
                );
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to process data-sharing-submit event from transaction {TxHash}", evt.Log.TransactionHash);
            throw;
        }
    }

    /// <summary>
    /// Find Dataset by blockchain dataId stored in SourceInfo
    /// Uses JSONB operators for reliable JSON querying regardless of formatting
    /// </summary>
    private async Task<Guid?> FindDatasetByBlockchainDataIdAsync(NpgsqlConnection connection, string dataId)
    {
        try
        {
            var sql = @"
                SELECT ""Id""
                FROM ""Datasets""
                WHERE ""SourceInfo""::jsonb @> @DataIdJson::jsonb
                LIMIT 1";

            var dataIdJson = $"{{\"blockchainDataId\": \"{dataId}\"}}";
            return await connection.QueryFirstOrDefaultAsync<Guid?>(sql, new { DataIdJson = dataIdJson });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error searching for Dataset with dataId {DataId}", dataId);
            return null;
        }
    }

    /// <summary>
    /// Create a new Dataset from blockchain data-sharing-submit event
    /// </summary>
    private async Task CreateDatasetFromBlockchainAsync(
        NpgsqlConnection connection,
        Guid datasetId,
        Guid ownerId,
        DataSharingSubmitJson dataSharingSubmit,
        string txHash,
        DateTime created)
    {
        // Detect data source type and generate appropriate name/description
        var isHealthData = !string.IsNullOrEmpty(dataSharingSubmit.SourceId) &&
                           dataSharingSubmit.SourceId.Equals("health-connect", StringComparison.OrdinalIgnoreCase);

        string name;
        string description;
        string sourceInfoJson;

        if (isHealthData)
        {
            name = dataSharingSubmit.SourceName ?? "Health Connect";
            var dataTypeCount = dataSharingSubmit.DataTypes?.Count ?? 0;
            var totalRecords = dataSharingSubmit.TotalRecords ?? 0;
            description = $"{name} - {totalRecords} records, {dataTypeCount} data types";

            sourceInfoJson = JsonSerializer.Serialize(new
            {
                blockchainDataId = dataSharingSubmit.DataId,
                sourceId = dataSharingSubmit.SourceId,
                totalRecords = dataSharingSubmit.TotalRecords ?? 0,
                dataTypeCount = dataSharingSubmit.DataTypes?.Count ?? 0,
                lastBlockchainSync = DateTime.UtcNow,
                blockchainTx = txHash
            });
        }
        else
        {
            // Banking data (default)
            name = dataSharingSubmit.BankName;
            description = $"{dataSharingSubmit.BankName} - {dataSharingSubmit.AccountCount} accounts, {dataSharingSubmit.TotalTransactions} transactions";

            sourceInfoJson = JsonSerializer.Serialize(new
            {
                blockchainDataId = dataSharingSubmit.DataId,
                bankId = dataSharingSubmit.BankId,
                accountCount = dataSharingSubmit.AccountCount,
                totalTransactions = dataSharingSubmit.TotalTransactions,
                lastBlockchainSync = DateTime.UtcNow,
                blockchainTx = txHash
            });
        }

        var insertSql = @"
            INSERT INTO ""Datasets"" (""Id"", ""OwnerId"", ""Name"", ""Description"", ""SourceInfo"", ""Created"", ""Changed"")
            VALUES (@Id, @OwnerId, @Name, @Description, @SourceInfo::jsonb, @Created, @Changed)";

        await connection.ExecuteAsync(insertSql, new
        {
            Id = datasetId,
            OwnerId = ownerId,
            Name = name,
            Description = description,
            SourceInfo = sourceInfoJson,
            Created = created,
            Changed = (DateTime?)null
        });
    }

    /// <summary>
    /// Update an existing Dataset from blockchain data-sharing-submit event
    /// </summary>
    private async Task UpdateDatasetFromBlockchainAsync(
        NpgsqlConnection connection,
        Guid datasetId,
        DataSharingSubmitJson dataSharingSubmit,
        string txHash)
    {
        // Detect data source type and generate appropriate description
        var isHealthData = !string.IsNullOrEmpty(dataSharingSubmit.SourceId) &&
                           dataSharingSubmit.SourceId.Equals("health-connect", StringComparison.OrdinalIgnoreCase);

        string description;
        string sourceInfoJson;

        if (isHealthData)
        {
            var sourceName = dataSharingSubmit.SourceName ?? "Health Connect";
            var dataTypeCount = dataSharingSubmit.DataTypes?.Count ?? 0;
            var totalRecords = dataSharingSubmit.TotalRecords ?? 0;
            description = $"{sourceName} - {totalRecords} records, {dataTypeCount} data types";

            sourceInfoJson = JsonSerializer.Serialize(new
            {
                blockchainDataId = dataSharingSubmit.DataId,
                sourceId = dataSharingSubmit.SourceId,
                totalRecords = dataSharingSubmit.TotalRecords ?? 0,
                dataTypeCount = dataSharingSubmit.DataTypes?.Count ?? 0,
                lastBlockchainSync = DateTime.UtcNow,
                blockchainTx = txHash
            });
        }
        else
        {
            // Banking data (default)
            description = $"{dataSharingSubmit.BankName} - {dataSharingSubmit.AccountCount} accounts, {dataSharingSubmit.TotalTransactions} transactions";

            sourceInfoJson = JsonSerializer.Serialize(new
            {
                blockchainDataId = dataSharingSubmit.DataId,
                bankId = dataSharingSubmit.BankId,
                accountCount = dataSharingSubmit.AccountCount,
                totalTransactions = dataSharingSubmit.TotalTransactions,
                lastBlockchainSync = DateTime.UtcNow,
                blockchainTx = txHash
            });
        }

        var updateSql = @"
            UPDATE ""Datasets""
            SET ""Description"" = @Description,
                ""SourceInfo"" = @SourceInfo::jsonb,
                ""Changed"" = @Changed
            WHERE ""Id"" = @Id";

        await connection.ExecuteAsync(updateSql, new
        {
            Id = datasetId,
            Description = description,
            SourceInfo = sourceInfoJson,
            Changed = DateTime.UtcNow
        });
    }

    /// <summary>
    /// Create or update MonetizationSettings for a dataset
    /// </summary>
    private async Task UpsertMonetizationSettingsAsync(
        NpgsqlConnection connection,
        Guid datasetId,
        Guid userId,
        DataSharingMonetization monetization)
    {
        // Check if MonetizationSettings already exists
        var checkSql = @"
            SELECT COUNT(*)
            FROM ""MonetizationSettings""
            WHERE ""DatasetId"" = @DatasetId AND ""UserId"" = @UserId";

        var exists = await connection.ExecuteScalarAsync<int>(checkSql, new { DatasetId = datasetId, UserId = userId }) > 0;

        // Create Preferences JSON with monetization details
        var preferences = JsonSerializer.Serialize(new
        {
            type = monetization.Type,
            currency = monetization.Currency,
            enabled = monetization.Enabled
        });

        if (exists)
        {
            // Update existing MonetizationSettings
            var updateSql = @"
                UPDATE ""MonetizationSettings""
                SET ""Price"" = @Price,
                    ""Preferences"" = @Preferences,
                    ""Changed"" = @Changed
                WHERE ""DatasetId"" = @DatasetId AND ""UserId"" = @UserId";

            await connection.ExecuteAsync(updateSql, new
            {
                DatasetId = datasetId,
                UserId = userId,
                Price = monetization.Price,
                Preferences = preferences,
                Changed = DateTime.UtcNow
            });

            _logger.LogDebug("Updated MonetizationSettings for Dataset {DatasetId}", datasetId);
        }
        else
        {
            // Insert new MonetizationSettings
            var insertSql = @"
                INSERT INTO ""MonetizationSettings"" (""Id"", ""UserId"", ""DatasetId"", ""Price"", ""Preferences"", ""Created"", ""Changed"")
                VALUES (@Id, @UserId, @DatasetId, @Price, @Preferences, @Created, @Changed)";

            await connection.ExecuteAsync(insertSql, new
            {
                Id = Guid.NewGuid(),
                UserId = userId,
                DatasetId = datasetId,
                Price = monetization.Price,
                Preferences = preferences,
                Created = DateTime.UtcNow,
                Changed = (DateTime?)null
            });

            _logger.LogDebug("Created MonetizationSettings for Dataset {DatasetId}", datasetId);
        }
    }

    /// <summary>
    /// Process a data-sharing-delete event from the blockchain
    /// This soft-deletes datasets by setting Status to 'deleted'
    /// </summary>
    private async Task ProcessDataSharingDeleteEventAsync(EventLog<RedatiumStoredEvent> evt)
    {
        try
        {
            var eventData = evt.Event;
            var txHash = evt.Log.TransactionHash;
            var blockNumber = (long)evt.Log.BlockNumber.Value;
            var senderAddress = eventData.Sender; // Transaction sender (must be dataset owner)

            // Parse JSON data
            DataSharingDeleteJson? dataSharingDelete;
            try
            {
                dataSharingDelete = JsonSerializer.Deserialize<DataSharingDeleteJson>(eventData.JsonData);
                if (dataSharingDelete == null)
                {
                    _logger.LogWarning("Failed to deserialize data-sharing-delete JSON from event {TxHash}", txHash);
                    return;
                }
            }
            catch (JsonException ex)
            {
                _logger.LogWarning(ex, "Invalid JSON in data-sharing-delete event {TxHash}: {Json}",
                    txHash, eventData.JsonData);
                return;
            }

            // Only process data-sharing-delete type
            if (dataSharingDelete.Type != "data-sharing-delete")
            {
                _logger.LogDebug("Skipping event {TxHash} with type {Type}", txHash, dataSharingDelete.Type);
                return;
            }

            _logger.LogInformation(
                "Processing data-sharing-delete from blockchain: TxHash={TxHash}, Block={Block}, DataId={DataId}, Bank={BankName}",
                txHash, blockNumber, dataSharingDelete.DataId, dataSharingDelete.BankName
            );

            // Map sender wallet address to UserId
            var userId = await GetUserIdByWalletAddressAsync(senderAddress);
            if (userId == null)
            {
                _logger.LogWarning(
                    "Wallet address {WalletAddress} not found in UserWallets table. Skipping data-sharing-delete from {TxHash} (user not registered)",
                    senderAddress, txHash
                );
                return;
            }

            _logger.LogInformation("Mapped wallet {WalletAddress} to UserId {UserId}",
                senderAddress, userId.Value);

            using var connection = new NpgsqlConnection(_connectionString);

            // Find existing Dataset by blockchain dataId in SourceInfo
            var datasetId = await FindDatasetByBlockchainDataIdAsync(connection, dataSharingDelete.DataId);

            if (!datasetId.HasValue)
            {
                _logger.LogWarning(
                    "Dataset with dataId {DataId} not found for deletion from {TxHash}. Skipping.",
                    dataSharingDelete.DataId, txHash
                );
                return;
            }

            // Verify that the dataset owner matches the event sender (security check)
            var ownerCheckSql = @"
                SELECT ""OwnerId"", ""Status""
                FROM ""Datasets""
                WHERE ""Id"" = @Id";

            var datasetInfo = await connection.QueryFirstOrDefaultAsync<dynamic>(
                ownerCheckSql,
                new { Id = datasetId.Value }
            );

            if (datasetInfo == null)
            {
                _logger.LogWarning("Dataset {DatasetId} not found during owner verification", datasetId.Value);
                return;
            }

            Guid datasetOwnerId = datasetInfo.OwnerId;
            string currentStatus = datasetInfo.Status;

            if (datasetOwnerId != userId.Value)
            {
                _logger.LogWarning(
                    "Deletion rejected: Dataset {DatasetId} owner {DatasetOwner} does not match event sender {SenderId}. Transaction {TxHash}",
                    datasetId.Value, datasetOwnerId, userId.Value, txHash
                );
                return;
            }

            // Check if already deleted (idempotency)
            if (currentStatus == "deleted")
            {
                _logger.LogInformation(
                    "Dataset {DatasetId} already deleted. Skipping duplicate delete event from {TxHash}",
                    datasetId.Value, txHash
                );
                return;
            }

            // Soft delete the dataset
            var deletedAt = DateTimeOffset.FromUnixTimeSeconds(dataSharingDelete.DeletedAt).UtcDateTime;

            var updateSql = @"
                UPDATE ""Datasets""
                SET ""Status"" = 'deleted',
                    ""DeletedAt"" = @DeletedAt,
                    ""BlockchainDeletionTx"" = @BlockchainTx,
                    ""Changed"" = @Changed
                WHERE ""Id"" = @Id AND ""Status"" = 'active'";

            var rowsAffected = await connection.ExecuteAsync(updateSql, new
            {
                Id = datasetId.Value,
                DeletedAt = deletedAt,
                BlockchainTx = txHash,
                Changed = DateTime.UtcNow
            });

            if (rowsAffected > 0)
            {
                _logger.LogInformation(
                    "Soft deleted Dataset {DatasetId} from blockchain event {TxHash} (DataId={DataId}, Owner={OwnerId}, Bank={BankName})",
                    datasetId.Value, txHash, dataSharingDelete.DataId, userId.Value, dataSharingDelete.BankName
                );
            }
            else
            {
                _logger.LogWarning(
                    "Dataset {DatasetId} was not updated - may have been deleted concurrently",
                    datasetId.Value
                );
            }

            // Note: MonetizationSettings are NOT deleted - kept for audit/history as per requirements
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to process data-sharing-delete event from transaction {TxHash}", evt.Log.TransactionHash);
            throw;
        }
    }

    /// <summary>
    /// Process a data-approve-accepted event from the blockchain
    /// This updates DataSharingRequest status to "approved"
    /// </summary>
    private async Task ProcessDataRequestAcceptAsync(EventLog<RedatiumStoredEvent> evt)
    {
        try
        {
            var eventData = evt.Event;
            var txHash = evt.Log.TransactionHash;
            var blockNumber = (long)evt.Log.BlockNumber.Value;

            // Parse JSON data
            DataRequestAcceptJson? dataRequestAccept;
            try
            {
                dataRequestAccept = JsonSerializer.Deserialize<DataRequestAcceptJson>(eventData.JsonData);
                if (dataRequestAccept == null)
                {
                    _logger.LogWarning("Failed to deserialize data-request-accept JSON from event {TxHash}", txHash);
                    return;
                }
            }
            catch (JsonException ex)
            {
                _logger.LogWarning(ex, "Invalid JSON in data-request-accept event {TxHash}: {Json}",
                    txHash, eventData.JsonData);
                return;
            }

            // Only process data-approve-accepted type
            if (dataRequestAccept.Type != "data-approve-accepted")
            {
                _logger.LogDebug("Skipping event {TxHash} with type {Type}", txHash, dataRequestAccept.Type);
                return;
            }

            _logger.LogInformation(
                "Processing data-approve-accepted from blockchain: TxHash={TxHash}, Block={Block}, RequestId={RequestId}, Owner={OwnerId}",
                txHash, blockNumber, dataRequestAccept.RequestId, dataRequestAccept.OwnerId
            );

            // Validate requestId format
            if (!Guid.TryParse(dataRequestAccept.RequestId, out var requestId))
            {
                _logger.LogWarning("Invalid RequestId format: {RequestId}. Skipping event {TxHash}",
                    dataRequestAccept.RequestId, txHash);
                return;
            }

            // Lookup owner user ID by wallet address (for verification)
            var ownerId = await GetUserIdByWalletAddressAsync(dataRequestAccept.OwnerId);
            if (ownerId == null)
            {
                _logger.LogWarning(
                    "Owner wallet address {WalletAddress} not found in UserWallets table. Skipping data-approve-accepted from {TxHash}",
                    dataRequestAccept.OwnerId, txHash
                );
                return;
            }

            _logger.LogInformation("Mapped owner wallet {WalletAddress} to UserId {UserId}",
                dataRequestAccept.OwnerId, ownerId.Value);

            using var connection = new NpgsqlConnection(_connectionString);

            // Find the DataSharingRequest by ID
            var findSql = @"
                SELECT ""Id"", ""Status"", ""OwnerId""
                FROM ""DataSharingRequests""
                WHERE ""Id"" = @Id";

            var existingRequest = await connection.QueryFirstOrDefaultAsync<dynamic>(findSql, new
            {
                Id = requestId
            });

            if (existingRequest == null)
            {
                _logger.LogWarning(
                    "DataSharingRequest {RequestId} not found. Cannot approve from blockchain tx {TxHash}",
                    requestId, txHash
                );
                return;
            }

            Guid dbRequestId = existingRequest.Id;
            string currentStatus = existingRequest.Status;
            Guid dbOwnerId = existingRequest.OwnerId;

            // Verify owner matches (security check)
            if (dbOwnerId != ownerId.Value)
            {
                _logger.LogWarning(
                    "Owner mismatch for DataSharingRequest {RequestId}. Database owner: {DbOwnerId}, Event owner: {EventOwnerId}. Skipping event {TxHash}",
                    requestId, dbOwnerId, ownerId.Value, txHash
                );
                return;
            }

            // Check if already approved (idempotency)
            if (currentStatus == "approved")
            {
                _logger.LogInformation(
                    "DataSharingRequest {RequestId} already approved. Skipping duplicate accept event from {TxHash}",
                    requestId, txHash
                );
                return;
            }

            // Update status to "approved"
            var updateSql = @"
                UPDATE ""DataSharingRequests""
                SET ""Status"" = @Status,
                    ""Changed"" = @Changed
                WHERE ""Id"" = @Id";

            await connection.ExecuteAsync(updateSql, new
            {
                Id = requestId,
                Status = "approved",
                Changed = DateTime.UtcNow
            });

            _logger.LogInformation(
                "Successfully updated DataSharingRequest {RequestId} status to 'approved' from blockchain event {TxHash}",
                requestId, txHash
            );
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to process data-approve-accepted event from transaction {TxHash}", evt.Log.TransactionHash);
            throw;
        }
    }

    /// <summary>
    /// Process a data-approve-rejected (decline) event from the blockchain
    /// This updates DataSharingRequest status to "denied"
    /// </summary>
    private async Task ProcessDataRequestDeclineAsync(EventLog<RedatiumStoredEvent> evt)
    {
        try
        {
            var eventData = evt.Event;
            var txHash = evt.Log.TransactionHash;
            var blockNumber = (long)evt.Log.BlockNumber.Value;

            // Parse JSON data
            DataRequestDeclineJson? dataRequestDecline;
            try
            {
                dataRequestDecline = JsonSerializer.Deserialize<DataRequestDeclineJson>(eventData.JsonData);
                if (dataRequestDecline == null)
                {
                    _logger.LogWarning("Failed to deserialize data-approve-rejected JSON from event {TxHash}", txHash);
                    return;
                }
            }
            catch (JsonException ex)
            {
                _logger.LogWarning(ex, "Invalid JSON in data-approve-rejected event {TxHash}: {Json}",
                    txHash, eventData.JsonData);
                return;
            }

            // Only process data-approve-rejected type
            if (dataRequestDecline.Type != "data-approve-rejected")
            {
                _logger.LogDebug("Skipping event {TxHash} with type {Type}", txHash, dataRequestDecline.Type);
                return;
            }

            _logger.LogInformation(
                "Processing data-approve-rejected from blockchain: TxHash={TxHash}, Block={Block}, RequestId={RequestId}, Owner={OwnerId}",
                txHash, blockNumber, dataRequestDecline.RequestId, dataRequestDecline.OwnerId
            );

            // Validate requestId format
            if (!Guid.TryParse(dataRequestDecline.RequestId, out var requestId))
            {
                _logger.LogWarning("Invalid RequestId format: {RequestId}. Skipping event {TxHash}",
                    dataRequestDecline.RequestId, txHash);
                return;
            }

            // Lookup owner user ID by wallet address (for verification)
            var ownerId = await GetUserIdByWalletAddressAsync(dataRequestDecline.OwnerId);
            if (ownerId == null)
            {
                _logger.LogWarning(
                    "Owner wallet address {WalletAddress} not found in UserWallets table. Skipping data-approve-rejected from {TxHash}",
                    dataRequestDecline.OwnerId, txHash
                );
                return;
            }

            _logger.LogInformation("Mapped owner wallet {WalletAddress} to UserId {UserId}",
                dataRequestDecline.OwnerId, ownerId.Value);

            using var connection = new NpgsqlConnection(_connectionString);

            // Find the DataSharingRequest by ID
            var findSql = @"
                SELECT ""Id"", ""Status"", ""OwnerId""
                FROM ""DataSharingRequests""
                WHERE ""Id"" = @Id";

            var existingRequest = await connection.QueryFirstOrDefaultAsync<dynamic>(findSql, new
            {
                Id = requestId
            });

            if (existingRequest == null)
            {
                _logger.LogWarning(
                    "DataSharingRequest {RequestId} not found. Cannot deny from blockchain tx {TxHash}",
                    requestId, txHash
                );
                return;
            }

            Guid dbRequestId = existingRequest.Id;
            string currentStatus = existingRequest.Status;
            Guid dbOwnerId = existingRequest.OwnerId;

            // Verify owner matches (security check)
            if (dbOwnerId != ownerId.Value)
            {
                _logger.LogWarning(
                    "Owner mismatch for DataSharingRequest {RequestId}. Database owner: {DbOwnerId}, Event owner: {EventOwnerId}. Skipping event {TxHash}",
                    requestId, dbOwnerId, ownerId.Value, txHash
                );
                return;
            }

            // Check if already denied (idempotency)
            if (currentStatus == "denied")
            {
                _logger.LogInformation(
                    "DataSharingRequest {RequestId} already denied. Skipping duplicate reject event from {TxHash}",
                    requestId, txHash
                );
                return;
            }

            // Update status to "denied"
            var updateSql = @"
                UPDATE ""DataSharingRequests""
                SET ""Status"" = @Status,
                    ""Changed"" = @Changed
                WHERE ""Id"" = @Id";

            await connection.ExecuteAsync(updateSql, new
            {
                Id = requestId,
                Status = "denied",
                Changed = DateTime.UtcNow
            });

            _logger.LogInformation(
                "Successfully updated DataSharingRequest {RequestId} status to 'denied' from blockchain event {TxHash}",
                requestId, txHash
            );
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to process data-approve-rejected event from transaction {TxHash}", evt.Log.TransactionHash);
            throw;
        }
    }

    // ============================================================
    // STATE CHANNEL EVENT POLLING
    // ============================================================

    private async Task PollForStateChannelEventsAsync(long fromBlock, long toBlock, CancellationToken cancellationToken)
    {
        var allChannelFundedEvents = new List<EventLog<ChannelFundedEvent>>();
        var allChallengePlayedEvents = new List<EventLog<ChallengePlayedEvent>>();
        var allChallengeRefutedEvents = new List<EventLog<ChallengeRefutedEvent>>();
        var allChallengeRespondedEvents = new List<EventLog<ChallengeRespondedEvent>>();
        var allChannelConcludedEvents = new List<EventLog<ChannelConcludedEvent>>();
        var allFundsWithdrawnEvents = new List<EventLog<FundsWithdrawnEvent>>();

        var currentFrom = fromBlock;
        while (currentFrom <= toBlock)
        {
            var batchToBlock = Math.Min(currentFrom + _blockchainSettings.BatchSize - 1, toBlock);

            try
            {
                // Query ChannelFunded events
                if (_channelFundedEvent != null)
                {
                    var fundedFilter = _channelFundedEvent.CreateFilterInput(
                        new BlockParameter((ulong)currentFrom),
                        new BlockParameter((ulong)batchToBlock)
                    );
                    var fundedEvents = await _channelFundedEvent.GetAllChangesAsync(fundedFilter);
                    _requestCount++;
                    allChannelFundedEvents.AddRange(fundedEvents);
                }

                // Query ChallengePlayed events
                if (_challengePlayedEvent != null)
                {
                    var challengeFilter = _challengePlayedEvent.CreateFilterInput(
                        new BlockParameter((ulong)currentFrom),
                        new BlockParameter((ulong)batchToBlock)
                    );
                    var challengeEvents = await _challengePlayedEvent.GetAllChangesAsync(challengeFilter);
                    _requestCount++;
                    allChallengePlayedEvents.AddRange(challengeEvents);
                }

                // Query ChallengeRefuted events
                if (_challengeRefutedEvent != null)
                {
                    var refutedFilter = _challengeRefutedEvent.CreateFilterInput(
                        new BlockParameter((ulong)currentFrom),
                        new BlockParameter((ulong)batchToBlock)
                    );
                    var refutedEvents = await _challengeRefutedEvent.GetAllChangesAsync(refutedFilter);
                    _requestCount++;
                    allChallengeRefutedEvents.AddRange(refutedEvents);
                }

                // Query ChallengeResponded events
                if (_challengeRespondedEvent != null)
                {
                    var respondedFilter = _challengeRespondedEvent.CreateFilterInput(
                        new BlockParameter((ulong)currentFrom),
                        new BlockParameter((ulong)batchToBlock)
                    );
                    var respondedEvents = await _challengeRespondedEvent.GetAllChangesAsync(respondedFilter);
                    _requestCount++;
                    allChallengeRespondedEvents.AddRange(respondedEvents);
                }

                // Query ChannelConcluded events
                if (_channelConcludedEvent != null)
                {
                    var concludedFilter = _channelConcludedEvent.CreateFilterInput(
                        new BlockParameter((ulong)currentFrom),
                        new BlockParameter((ulong)batchToBlock)
                    );
                    var concludedEvents = await _channelConcludedEvent.GetAllChangesAsync(concludedFilter);
                    _requestCount++;
                    allChannelConcludedEvents.AddRange(concludedEvents);
                }

                // Query FundsWithdrawn events
                if (_fundsWithdrawnEvent != null)
                {
                    var withdrawnFilter = _fundsWithdrawnEvent.CreateFilterInput(
                        new BlockParameter((ulong)currentFrom),
                        new BlockParameter((ulong)batchToBlock)
                    );
                    var withdrawnEvents = await _fundsWithdrawnEvent.GetAllChangesAsync(withdrawnFilter);
                    _requestCount++;
                    allFundsWithdrawnEvents.AddRange(withdrawnEvents);
                }

                _logger.LogDebug(
                    "Found {FundedCount} ChannelFunded, {ChallengeCount} ChallengePlayed, {RefutedCount} ChallengeRefuted, {RespondedCount} ChallengeResponded, {ConcludedCount} ChannelConcluded, {WithdrawnCount} FundsWithdrawn events in blocks {FromBlock}-{ToBlock}",
                    allChannelFundedEvents.Count, allChallengePlayedEvents.Count, allChallengeRefutedEvents.Count, allChallengeRespondedEvents.Count, allChannelConcludedEvents.Count, allFundsWithdrawnEvents.Count, currentFrom, batchToBlock);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to query state channel events for blocks {FromBlock}-{ToBlock}", currentFrom, batchToBlock);
            }

            currentFrom = batchToBlock + 1;

            if (currentFrom <= toBlock)
            {
                await Task.Delay(1000, cancellationToken);
            }
        }

        _logger.LogInformation(
            "Processing state channel events: {FundedCount} ChannelFunded, {ChallengeCount} ChallengePlayed, {RefutedCount} ChallengeRefuted, {RespondedCount} ChallengeResponded, {ConcludedCount} ChannelConcluded, {WithdrawnCount} FundsWithdrawn",
            allChannelFundedEvents.Count, allChallengePlayedEvents.Count, allChallengeRefutedEvents.Count, allChallengeRespondedEvents.Count, allChannelConcludedEvents.Count, allFundsWithdrawnEvents.Count);

        // Process ChannelFunded events — notify seller that buyer has deposited
        foreach (var evt in allChannelFundedEvents)
        {
            try
            {
                var channelIdHex = "0x" + BitConverter.ToString(evt.Event.ChannelId).Replace("-", "").ToLower();
                _logger.LogInformation("Processing ChannelFunded: channelId={ChannelId}, funder={Funder}, amount={Amount}",
                    channelIdHex, evt.Event.Funder, evt.Event.Amount);

                using var connection = new NpgsqlConnection(_connectionString);
                await connection.OpenAsync(cancellationToken);

                // Look up channel participants to notify the other party
                var channel = await connection.QuerySingleOrDefaultAsync<dynamic>(
                    @"SELECT ""Participant0"", ""Participant1"" FROM ""StateChannels"" WHERE ""ChannelId"" = @ChannelId",
                    new { ChannelId = channelIdHex });

                if (channel != null)
                {
                    var fundedPayload = new
                    {
                        channelId = channelIdHex,
                        funder = evt.Event.Funder.ToLower(),
                        amount = evt.Event.Amount.ToString()
                    };
                    // Notify both participants
                    await _hubContext.Clients.Group(((string)channel.Participant0).ToLower()).SendAsync("ChannelFunded", fundedPayload);
                    await _hubContext.Clients.Group(((string)channel.Participant1).ToLower()).SendAsync("ChannelFunded", fundedPayload);
                    _logger.LogInformation("Sent ChannelFunded SignalR notification for channel {ChannelId}", channelIdHex);
                }
                else
                {
                    _logger.LogWarning("ChannelFunded event for unknown channel {ChannelId}", channelIdHex);
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error processing ChannelFunded event");
            }
        }

        // Process ChannelConcluded events (replaces ChannelFinalized)
        foreach (var evt in allChannelConcludedEvents)
        {
            try
            {
                var channelIdHex = "0x" + BitConverter.ToString(evt.Event.ChannelId).Replace("-", "").ToLower();
                _logger.LogInformation("Processing ChannelConcluded: channelId={ChannelId}, buyerPayout={BuyerPayout}, sellerPayout={SellerPayout}",
                    channelIdHex, evt.Event.BuyerPayout, evt.Event.SellerPayout);

                using var connection = new NpgsqlConnection(_connectionString);
                await connection.OpenAsync(cancellationToken);

                await connection.ExecuteAsync(
                    @"UPDATE ""StateChannels"" SET ""Status"" = 'Finalized',
                      ""Allocation0"" = @Allocation0, ""Allocation1"" = @Allocation1,
                      ""CloseTxHash"" = @CloseTxHash, ""Changed"" = @Changed
                      WHERE ""ChannelId"" = @ChannelId",
                    new
                    {
                        ChannelId = channelIdHex,
                        Allocation0 = (decimal)evt.Event.BuyerPayout,
                        Allocation1 = (decimal)evt.Event.SellerPayout,
                        CloseTxHash = evt.Log.TransactionHash,
                        Changed = DateTime.UtcNow
                    });

                _logger.LogInformation("Updated StateChannel {ChannelId} to Finalized (concluded)", channelIdHex);

                // Settle any linked VirtualEscrow (payment to seller)
                try
                {
                    using var scope = _serviceProvider.CreateScope();
                    var stateChannelService = scope.ServiceProvider.GetRequiredService<IStateChannelService>();
                    await stateChannelService.SettlePurchaseAsync(
                        channelIdHex,
                        evt.Event.BuyerPayout.ToString(),
                        evt.Event.SellerPayout.ToString());
                }
                catch (Exception settleEx)
                {
                    _logger.LogWarning(settleEx,
                        "Failed to auto-settle purchase for channel {ChannelId} (will be retried via API)",
                        channelIdHex);
                }

                // Notify both participants via SignalR
                var concludedChannel = await connection.QuerySingleOrDefaultAsync<dynamic>(
                    @"SELECT ""Participant0"", ""Participant1"" FROM ""StateChannels"" WHERE ""ChannelId"" = @ChannelId",
                    new { ChannelId = channelIdHex });

                if (concludedChannel != null)
                {
                    var concludedPayload = new
                    {
                        channelId = channelIdHex,
                        buyerPayout = evt.Event.BuyerPayout.ToString(),
                        sellerPayout = evt.Event.SellerPayout.ToString()
                    };
                    await _hubContext.Clients.Group(((string)concludedChannel.Participant0).ToLower()).SendAsync("ChannelConcluded", concludedPayload);
                    await _hubContext.Clients.Group(((string)concludedChannel.Participant1).ToLower()).SendAsync("ChannelConcluded", concludedPayload);
                    _logger.LogInformation("Sent ChannelConcluded SignalR notification for channel {ChannelId}", channelIdHex);
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error processing ChannelConcluded event");
            }
        }

        // Process ChallengePlayed events (replaces ChallengeRaised)
        foreach (var evt in allChallengePlayedEvents)
        {
            try
            {
                var channelIdHex = "0x" + BitConverter.ToString(evt.Event.ChannelId).Replace("-", "").ToLower();
                _logger.LogInformation("Processing ChallengePlayed: channelId={ChannelId}, turnNum={TurnNum}, endTime={EndTime}",
                    channelIdHex, evt.Event.TurnNum, evt.Event.EndTime);

                using var connection = new NpgsqlConnection(_connectionString);
                await connection.OpenAsync(cancellationToken);

                // Update channel status
                await connection.ExecuteAsync(
                    @"UPDATE ""StateChannels"" SET ""Status"" = 'Challenged', ""Changed"" = @Changed WHERE ""ChannelId"" = @ChannelId",
                    new { ChannelId = channelIdHex, Changed = DateTime.UtcNow });

                // Insert challenge record
                var endTimeTimestamp = (long)evt.Event.EndTime;
                var endTimeDateTime = DateTimeOffset.FromUnixTimeSeconds(endTimeTimestamp).UtcDateTime;
                await connection.ExecuteAsync(
                    @"INSERT INTO ""Challenges"" (""Id"", ""ChannelId"", ""ChallengerAddress"", ""TurnNum"",
                      ""StateHash"", ""ChallengeExpiry"", ""Resolved"", ""Created"", ""Changed"")
                      VALUES (@Id, @ChannelId, @ChallengerAddress, @TurnNum, @StateHash, @ChallengeExpiry, false, @Created, @Changed)",
                    new
                    {
                        Id = Guid.NewGuid(),
                        ChannelId = channelIdHex,
                        ChallengerAddress = "unknown", // ChallengePlayed event does not include challenger address
                        TurnNum = (long)evt.Event.TurnNum,
                        StateHash = "0x", // Not emitted in event; placeholder
                        ChallengeExpiry = endTimeDateTime,
                        Created = DateTime.UtcNow,
                        Changed = DateTime.UtcNow
                    });

                _logger.LogInformation("Inserted Challenge for channel {ChannelId}", channelIdHex);

                // Notify both participants via SignalR
                var challengeChannel = await connection.QuerySingleOrDefaultAsync<dynamic>(
                    @"SELECT ""Participant0"", ""Participant1"" FROM ""StateChannels"" WHERE ""ChannelId"" = @ChannelId",
                    new { ChannelId = channelIdHex });

                if (challengeChannel != null)
                {
                    var challengePayload = new
                    {
                        channelId = channelIdHex,
                        turnNum = (long)evt.Event.TurnNum,
                        endTime = (long)evt.Event.EndTime
                    };
                    await _hubContext.Clients.Group(((string)challengeChannel.Participant0).ToLower()).SendAsync("ChallengeDetected", challengePayload);
                    await _hubContext.Clients.Group(((string)challengeChannel.Participant1).ToLower()).SendAsync("ChallengeDetected", challengePayload);
                    _logger.LogInformation("Sent ChallengeDetected SignalR notification for channel {ChannelId}", channelIdHex);
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error processing ChallengePlayed event");
            }
        }

        // Process ChallengeRefuted events — mark challenge as resolved, revert channel to Open
        foreach (var evt in allChallengeRefutedEvents)
        {
            try
            {
                var channelIdHex = "0x" + BitConverter.ToString(evt.Event.ChannelId).Replace("-", "").ToLower();
                _logger.LogInformation("Processing ChallengeRefuted: channelId={ChannelId}, refutationTurnNum={TurnNum}",
                    channelIdHex, evt.Event.RefutationTurnNum);

                using var connection = new NpgsqlConnection(_connectionString);
                await connection.OpenAsync(cancellationToken);

                // Resolve the challenge
                await connection.ExecuteAsync(
                    @"UPDATE ""Challenges"" SET ""Resolved"" = true, ""Changed"" = @Changed WHERE ""ChannelId"" = @ChannelId AND ""Resolved"" = false",
                    new { ChannelId = channelIdHex, Changed = DateTime.UtcNow });

                // Revert channel status back to Open
                await connection.ExecuteAsync(
                    @"UPDATE ""StateChannels"" SET ""Status"" = 'Open', ""Changed"" = @Changed WHERE ""ChannelId"" = @ChannelId AND ""Status"" = 'Challenged'",
                    new { ChannelId = channelIdHex, Changed = DateTime.UtcNow });

                _logger.LogInformation("Challenge refuted for channel {ChannelId}, reverted to Open", channelIdHex);

                // Notify both participants via SignalR
                var refutedChannel = await connection.QuerySingleOrDefaultAsync<dynamic>(
                    @"SELECT ""Participant0"", ""Participant1"" FROM ""StateChannels"" WHERE ""ChannelId"" = @ChannelId",
                    new { ChannelId = channelIdHex });

                if (refutedChannel != null)
                {
                    var refutedPayload = new
                    {
                        channelId = channelIdHex,
                        refutationTurnNum = (long)evt.Event.RefutationTurnNum
                    };
                    await _hubContext.Clients.Group(((string)refutedChannel.Participant0).ToLower()).SendAsync("ChallengeRefuted", refutedPayload);
                    await _hubContext.Clients.Group(((string)refutedChannel.Participant1).ToLower()).SendAsync("ChallengeRefuted", refutedPayload);
                    _logger.LogInformation("Sent ChallengeRefuted SignalR notification for channel {ChannelId}", channelIdHex);
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error processing ChallengeRefuted event");
            }
        }

        // Process ChallengeResponded events — mark challenge as resolved, revert channel to Open
        foreach (var evt in allChallengeRespondedEvents)
        {
            try
            {
                var channelIdHex = "0x" + BitConverter.ToString(evt.Event.ChannelId).Replace("-", "").ToLower();
                _logger.LogInformation("Processing ChallengeResponded: channelId={ChannelId}, responseTurnNum={TurnNum}",
                    channelIdHex, evt.Event.ResponseTurnNum);

                using var connection = new NpgsqlConnection(_connectionString);
                await connection.OpenAsync(cancellationToken);

                // Resolve the challenge
                await connection.ExecuteAsync(
                    @"UPDATE ""Challenges"" SET ""Resolved"" = true, ""Changed"" = @Changed WHERE ""ChannelId"" = @ChannelId AND ""Resolved"" = false",
                    new { ChannelId = channelIdHex, Changed = DateTime.UtcNow });

                // Revert channel status back to Open
                await connection.ExecuteAsync(
                    @"UPDATE ""StateChannels"" SET ""Status"" = 'Open', ""Changed"" = @Changed WHERE ""ChannelId"" = @ChannelId AND ""Status"" = 'Challenged'",
                    new { ChannelId = channelIdHex, Changed = DateTime.UtcNow });

                _logger.LogInformation("Challenge responded for channel {ChannelId}, reverted to Open", channelIdHex);

                // Notify both participants via SignalR
                var respondedChannel = await connection.QuerySingleOrDefaultAsync<dynamic>(
                    @"SELECT ""Participant0"", ""Participant1"" FROM ""StateChannels"" WHERE ""ChannelId"" = @ChannelId",
                    new { ChannelId = channelIdHex });

                if (respondedChannel != null)
                {
                    var respondedPayload = new
                    {
                        channelId = channelIdHex,
                        responseTurnNum = (long)evt.Event.ResponseTurnNum
                    };
                    await _hubContext.Clients.Group(((string)respondedChannel.Participant0).ToLower()).SendAsync("ChallengeResponded", respondedPayload);
                    await _hubContext.Clients.Group(((string)respondedChannel.Participant1).ToLower()).SendAsync("ChallengeResponded", respondedPayload);
                    _logger.LogInformation("Sent ChallengeResponded SignalR notification for channel {ChannelId}", channelIdHex);
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error processing ChallengeResponded event");
            }
        }

        // Process FundsWithdrawn events (replaces Withdrawn)
        foreach (var evt in allFundsWithdrawnEvents)
        {
            try
            {
                var channelIdHex = "0x" + BitConverter.ToString(evt.Event.ChannelId).Replace("-", "").ToLower();
                _logger.LogInformation("Processing FundsWithdrawn: channelId={ChannelId}, participant={Participant}, amount={Amount}",
                    channelIdHex, evt.Event.Participant, evt.Event.Amount);

                using var connection = new NpgsqlConnection(_connectionString);
                await connection.OpenAsync(cancellationToken);

                // Mark as Withdrawn when participant withdraws from a finalized channel
                await connection.ExecuteAsync(
                    @"UPDATE ""StateChannels"" SET ""Status"" = 'Withdrawn', ""Changed"" = @Changed WHERE ""ChannelId"" = @ChannelId AND ""Status"" = 'Finalized'",
                    new { ChannelId = channelIdHex, Changed = DateTime.UtcNow });

                _logger.LogInformation("Updated channel {ChannelId} status to Withdrawn", channelIdHex);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error processing FundsWithdrawn event");
            }
        }
    }

    /// <summary>
    /// Helper class for Dapper mapping
    /// </summary>
    private class DataTransaction
    {
        public Guid Id { get; set; }
        public Guid BuyerId { get; set; }
        public Guid SellerId { get; set; }
        public Guid DatasetId { get; set; }
        public decimal Amount { get; set; }
        public string Status { get; set; } = string.Empty;
        public string? BlockchainTx { get; set; }
        public DateTime Created { get; set; }
        public DateTime? Changed { get; set; }
    }

    /// <summary>
    /// Get sync state from database using scoped repository
    /// </summary>
    private async Task<Entities.Blockchain.BlockchainSyncState?> GetSyncStateAsync(string contractType)
    {
        using var scope = _serviceProvider.CreateScope();
        var repository = scope.ServiceProvider.GetRequiredService<Repositories.IBlockchainSyncRepository>();
        return await repository.GetSyncStateAsync(contractType);
    }

    /// <summary>
    /// Update sync state in database using scoped repository
    /// </summary>
    private async Task<bool> UpdateSyncStateAsync(string contractType, long lastProcessedBlock, long lastConfirmedBlock)
    {
        using var scope = _serviceProvider.CreateScope();
        var repository = scope.ServiceProvider.GetRequiredService<Repositories.IBlockchainSyncRepository>();
        return await repository.UpdateLastProcessedBlockAsync(contractType, lastProcessedBlock, lastConfirmedBlock);
    }

    /// <summary>
    /// Initialize sync state if it doesn't exist
    /// </summary>
    private async Task<Entities.Blockchain.BlockchainSyncState> EnsureSyncStateAsync(string contractType, long startBlock)
    {
        using var scope = _serviceProvider.CreateScope();
        var repository = scope.ServiceProvider.GetRequiredService<Repositories.IBlockchainSyncRepository>();

        var syncState = await repository.GetSyncStateAsync(contractType);
        if (syncState == null)
        {
            _logger.LogInformation("Creating new sync state for {ContractType} starting from block {Block}",
                contractType, startBlock);
            syncState = await repository.CreateSyncStateAsync(
                contractType,
                startBlock,
                _blockchainSettings.RequiredConfirmations);
        }

        return syncState;
    }

    /// <summary>
    /// Subscribe to blockchain events via WebSocket for real-time notifications
    /// </summary>
    private async Task SubscribeToEventsAsync(CancellationToken cancellationToken)
    {
        if (_webSocketClient == null)
        {
            _logger.LogError("WebSocket client is null. Cannot subscribe to events.");
            return;
        }

        _logger.LogInformation("Starting WebSocket event subscriptions...");

        try
        {
            // Create cancellation token for subscriptions
            _subscriptionCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);

            // Subscribe to new block headers to track blockchain progress
            var blockHeaderSubscription = new EthNewBlockHeadersObservableSubscription(_webSocketClient);
            _lastBlockReceivedAt = DateTime.UtcNow;

            blockHeaderSubscription.GetSubscriptionDataResponsesAsObservable().Subscribe(
                blockHeader =>
                {
                    try
                    {
                        _lastBlockReceivedAt = DateTime.UtcNow;
                        var blockNum = blockHeader?.Number?.Value ?? 0;
                        _blocksSinceLastPoll++;

                        if (_blocksSinceLastPoll < PollEveryNthBlock)
                        {
                            _logger.LogDebug("Skipping poll (block {Count}/{Total}), block #{BlockNumber}",
                                _blocksSinceLastPoll, PollEveryNthBlock, blockNum);
                            return;
                        }

                        _logger.LogInformation("New block received via WebSocket: #{BlockNumber} — polling (every {Nth} blocks)", blockNum, PollEveryNthBlock);
                        _blocksSinceLastPoll = 0;

                        // Trigger event polling for the new block
                        if (blockHeader?.Number != null)
                        {
                            _ = Task.Run(async () =>
                            {
                                try
                                {
                                    // Get actual current block to process
                                    await PollForEventsAsync(_subscriptionCts.Token);
                                }
                                catch (Exception ex)
                                {
                                    _logger.LogError(ex, "Error querying events for block");
                                }
                            });
                        }
                    }
                    catch (Exception ex)
                    {
                        _logger.LogError(ex, "Error processing new block header");
                    }
                },
                error =>
                {
                    _logger.LogError(error, "WebSocket block header subscription errored. Triggering reconnection...");
                    _subscriptionCts?.Cancel();
                },
                () =>
                {
                    _logger.LogWarning("WebSocket block header subscription completed unexpectedly. Triggering reconnection...");
                    _subscriptionCts?.Cancel();
                }
            );

            await blockHeaderSubscription.SubscribeAsync();
            _logger.LogInformation("Subscribed to new block headers");

            // Keep subscription alive with heartbeat watchdog
            while (!_subscriptionCts.Token.IsCancellationRequested)
            {
                await Task.Delay(5000, _subscriptionCts.Token);

                // Heartbeat check: if no blocks received for too long, the connection is likely dead
                var secondsSinceLastBlock = (DateTime.UtcNow - _lastBlockReceivedAt).TotalSeconds;
                if (secondsSinceLastBlock > WebSocketHeartbeatTimeoutSeconds)
                {
                    _logger.LogWarning(
                        "WebSocket heartbeat timeout: no blocks received for {Seconds}s (threshold: {Threshold}s). Connection appears dead.",
                        (int)secondsSinceLastBlock, WebSocketHeartbeatTimeoutSeconds);
                    break;
                }
            }
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            _logger.LogInformation("WebSocket subscription cancelled (service stopping)");
            return; // Don't reconnect if the service itself is stopping
        }
        catch (OperationCanceledException)
        {
            // Subscription CTS was cancelled by onError/onCompleted handlers — fall through to reconnect
            _logger.LogInformation("WebSocket subscription cancelled (stream ended)");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in WebSocket subscription");
        }

        // If we get here, the WebSocket died — attempt reconnection
        if (!cancellationToken.IsCancellationRequested)
        {
            await HandleWebSocketDisconnectAsync(cancellationToken);
        }
    }

    /// <summary>
    /// Query events for a specific block range via WebSocket
    /// </summary>
    private async Task QueryEventsForBlockAsync(long blockNumber, CancellationToken cancellationToken)
    {
        try
        {
            // Apply confirmation depth
            var confirmedBlock = blockNumber - _blockchainSettings.RequiredConfirmations;

            // Only process if we have new confirmed blocks
            if (confirmedBlock <= _lastProcessedBlock)
            {
                return;
            }

            // Query events from last processed to confirmed block
            var fromBlock = _lastProcessedBlock + 1;
            var toBlock = Math.Min(confirmedBlock, fromBlock + _blockchainSettings.MaxCatchupBlocks - 1);

            _logger.LogDebug("Querying events via WebSocket from block {FromBlock} to {ToBlock}", fromBlock, toBlock);

            // Use HTTP polling logic to query events (reuse existing method)
            await PollForEventsAsync(cancellationToken);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error querying events for block {BlockNumber}", blockNumber);
        }
    }

    /// <summary>
    /// Handle WebSocket disconnection with reconnection logic
    /// </summary>
    private async Task HandleWebSocketDisconnectAsync(CancellationToken cancellationToken)
    {
        _logger.LogWarning("WebSocket disconnected. Attempting to reconnect...");

        while (_webSocketReconnectAttempts < _blockchainSettings.MaxWebSocketReconnectAttempts && !cancellationToken.IsCancellationRequested)
        {
            _webSocketReconnectAttempts++;
            _logger.LogInformation("Reconnection attempt {Attempt}/{MaxAttempts}",
                _webSocketReconnectAttempts, _blockchainSettings.MaxWebSocketReconnectAttempts);

            // Wait before reconnecting
            await Task.Delay(_blockchainSettings.WebSocketReconnectDelayMs, cancellationToken);

            // Try to reconnect
            if (await InitializeWebSocketConnectionAsync())
            {
                _logger.LogInformation("WebSocket reconnected successfully");

                // Query missed events during disconnection via HTTP
                _logger.LogInformation("Querying missed events via HTTP during WebSocket disconnection...");
                await QueryMissedEventsAsync(cancellationToken);

                // Reset reconnect attempts and restart subscription
                _webSocketReconnectAttempts = 0;
                await SubscribeToEventsAsync(cancellationToken);
                return;
            }

            _logger.LogWarning("WebSocket reconnection attempt {Attempt} failed", _webSocketReconnectAttempts);
        }

        // Max reconnection attempts reached - fall back to HTTP polling
        _logger.LogError("WebSocket reconnection failed after {Attempts} attempts. Falling back to HTTP polling.",
            _webSocketReconnectAttempts);

        _useWebSocket = false;

        // Use HTTP polling from now on
        while (!cancellationToken.IsCancellationRequested)
        {
            try
            {
                await PollForEventsAsync(cancellationToken);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error during HTTP polling fallback");
            }

            await Task.Delay(TimeSpan.FromSeconds(_blockchainSettings.EventPollingIntervalSeconds), cancellationToken);
        }
    }

    /// <summary>
    /// Query missed events via HTTP after WebSocket reconnection
    /// </summary>
    private async Task QueryMissedEventsAsync(CancellationToken cancellationToken)
    {
        if (_web3 == null)
        {
            _logger.LogWarning("HTTP Web3 instance is null. Cannot query missed events.");
            return;
        }

        try
        {
            _logger.LogInformation("Querying missed events from block {FromBlock}...", _lastProcessedBlock + 1);

            // Use HTTP polling to catch up on missed events
            await PollForEventsAsync(cancellationToken);

            _logger.LogInformation("Finished querying missed events");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error querying missed events");
        }
    }
}
