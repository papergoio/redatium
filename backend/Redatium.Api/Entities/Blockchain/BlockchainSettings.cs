namespace Redatium.Api.Entities.Blockchain;

/// <summary>
/// Configuration settings for blockchain integration
/// </summary>
public class BlockchainSettings
{
    /// <summary>
    /// Enable or disable blockchain event polling
    /// </summary>
    public bool Enabled { get; set; } = true;

    /// <summary>
    /// Network name (e.g., "Sepolia", "Mainnet")
    /// </summary>
    public string Network { get; set; } = string.Empty;

    /// <summary>
    /// Ethereum chain ID (11155111 for Sepolia)
    /// </summary>
    public int ChainId { get; set; }

    /// <summary>
    /// RPC endpoint URL for connecting to Ethereum node
    /// </summary>
    public string RpcUrl { get; set; } = string.Empty;

    /// <summary>
    /// Deployed smart contract address (SolidusDataMarketplace and RedatiumRegistry for data transactions)
    /// </summary>
    public string ContractAddress { get; set; } = string.Empty;

    /// <summary>
    /// Registry contract address for user registration events
    /// </summary>
    public string RegistryContractAddress { get; set; } = string.Empty;

    /// <summary>
    /// Transaction contract address for transaction-started events
    /// </summary>
    public string TransactionContractAddress { get; set; } = string.Empty;

    /// <summary>
    /// WebSocket RPC endpoint URL for real-time event subscriptions (wss://)
    /// If not set or EnableWebSocket is false, will fallback to HTTP polling
    /// </summary>
    public string WebSocketRpcUrl { get; set; } = string.Empty;

    /// <summary>
    /// Enable WebSocket subscriptions for real-time events (default: true)
    /// If false or WebSocket fails, will fallback to HTTP polling
    /// </summary>
    public bool EnableWebSocket { get; set; } = true;

    /// <summary>
    /// Interval in seconds between event polling queries (used when WebSocket disabled or as fallback)
    /// </summary>
    public int EventPollingIntervalSeconds { get; set; } = 30;

    /// <summary>
    /// Block number to start querying events from (0 for genesis)
    /// Only used on first initialization if database has no sync state
    /// </summary>
    public long StartFromBlock { get; set; } = 0;

    /// <summary>
    /// Number of blocks to query in each batch (pagination)
    /// </summary>
    public int BatchSize { get; set; } = 2000;

    /// <summary>
    /// Maximum number of blocks to retry failed event processing.
    /// If last processed block falls behind by more than this threshold,
    /// skip to recent blocks to avoid being stuck on old failures.
    /// </summary>
    public int MaxBlockRetryThreshold { get; set; } = 100000;

    /// <summary>
    /// Number of block confirmations required before processing events (default: 12)
    /// Prevents issues from chain reorganizations (~3 minutes on Ethereum)
    /// </summary>
    public int RequiredConfirmations { get; set; } = 12;

    /// <summary>
    /// Maximum number of blocks to catch up on service startup (default: 10000)
    /// Prevents very slow startups after long downtime
    /// </summary>
    public int MaxCatchupBlocks { get; set; } = 10000;

    /// <summary>
    /// WebSocket reconnection delay in milliseconds (default: 5000ms = 5 seconds)
    /// </summary>
    public int WebSocketReconnectDelayMs { get; set; } = 5000;

    /// <summary>
    /// Maximum WebSocket reconnection attempts before falling back to polling (default: 3)
    /// Set to -1 for infinite retries
    /// </summary>
    public int MaxWebSocketReconnectAttempts { get; set; } = 3;

    /// <summary>
    /// Delay in milliseconds between polling different contracts (default: 1000ms = 1 second)
    /// Helps spread API requests over time and avoid rate limiting
    /// </summary>
    public int ContractPollingDelayMs { get; set; } = 1000;

    /// <summary>
    /// When behind by more than this many blocks, fast-forward to near the chain head
    /// instead of crawling through millions of old blocks. The scanner will jump to
    /// (currentBlock - FastForwardBuffer) and only scan recent blocks.
    /// Set to 0 to disable fast-forward. Default: 50000 blocks (~7 days on Sepolia)
    /// </summary>
    public long FastForwardThreshold { get; set; } = 50000;

    /// <summary>
    /// Number of blocks before the chain head to jump to when fast-forwarding.
    /// This buffer ensures we don't miss very recent events.
    /// Default: 1000 blocks (~3.3 hours on Sepolia at 12s/block)
    /// </summary>
    public long FastForwardBuffer { get; set; } = 1000;

    /// <summary>
    /// DataTransferAdjudicator contract address for channel fund/challenge/conclude/withdraw events.
    /// Replaces the old StateChannelAdjudicatorAddress and DataExchangeAppAddress (now a single contract).
    /// </summary>
    public string DataTransferAdjudicatorAddress { get; set; } = string.Empty;
}
