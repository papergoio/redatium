using Dapper;
using Npgsql;
using Nethereum.Util;
using Redatium.Api.DTOs.StateChannel;
using Redatium.Api.Entities.StateChannel;
using Redatium.Api.Interfaces;

namespace Redatium.Api.Services;

public class StateChannelService : IStateChannelService
{
    private readonly string _connectionString;
    private readonly ILogger<StateChannelService> _logger;
    private readonly IConfiguration _configuration;

    public StateChannelService(
        IConfiguration configuration,
        ILogger<StateChannelService> logger)
    {
        _connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("Connection string not found.");
        _logger = logger;
        _configuration = configuration;
    }

    public async Task<StateChannelDto> OpenChannelAsync(OpenChannelRequest request)
    {
        var nonce = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();

        // Generate channelId = keccak256(participant0, participant1, nonce)
        var channelId = new Sha3Keccack().CalculateHashFromHex(
            request.CounterpartyAddress.ToLower().Replace("0x", "") +
            nonce.ToString("x64"));
        channelId = "0x" + channelId;

        var channel = new Entities.StateChannel.StateChannel
        {
            Id = Guid.NewGuid(),
            ChannelId = channelId,
            Participant0 = request.CounterpartyAddress.ToLower(),
            Participant1 = "", // filled on-chain when counterparty joins
            ChannelNonce = nonce,
            Allocation0 = request.DepositAmountEth,
            Allocation1 = 0,
            LatestTurnNum = 0,
            Status = "Open",
            ChannelType = "P2P",
            Created = DateTime.UtcNow
        };

        using var connection = new NpgsqlConnection(_connectionString);
        await connection.ExecuteAsync(@"
            INSERT INTO ""StateChannels""
            (""Id"", ""ChannelId"", ""Participant0"", ""Participant1"", ""ChannelNonce"",
             ""Allocation0"", ""Allocation1"", ""LatestTurnNum"", ""Status"", ""ChannelType"", ""Created"")
            VALUES
            (@Id, @ChannelId, @Participant0, @Participant1, @ChannelNonce,
             @Allocation0, @Allocation1, @LatestTurnNum, @Status, @ChannelType, @Created)",
            channel);

        _logger.LogInformation("Channel opened: {ChannelId} for {P0}",
            channelId, channel.Participant0);

        return MapToDto(channel);
    }

    public async Task<StateChannelDto> CooperativeCloseAsync(CooperativeCloseRequest request)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var channel = await connection.QueryFirstOrDefaultAsync<Entities.StateChannel.StateChannel>(@"
            SELECT * FROM ""StateChannels"" WHERE ""ChannelId"" = @ChannelId",
            new { request.ChannelId });

        if (channel == null)
            throw new Common.Exceptions.BusinessException("SC-404", "Channel not found");

        if (channel.Status == "Finalized")
            throw new Common.Exceptions.BusinessException("SC-400", "Channel already finalized");

        // In P2P mode, both signatures come from the two participants (client-side).
        // The backend just records the final state — on-chain settlement is done by the clients.
        await connection.ExecuteAsync(@"
            UPDATE ""StateChannels""
            SET ""Allocation0"" = @Allocation0, ""Allocation1"" = @Allocation1,
                ""Status"" = 'Finalized', ""Changed"" = @Changed
            WHERE ""ChannelId"" = @ChannelId",
            new
            {
                request.ChannelId,
                Allocation0 = request.FinalAllocation0,
                Allocation1 = request.FinalAllocation1,
                Changed = DateTime.UtcNow
            });

        channel.Allocation0 = request.FinalAllocation0;
        channel.Allocation1 = request.FinalAllocation1;
        channel.Status = "Finalized";

        _logger.LogInformation("Channel closed (P2P cooperative): {ChannelId}", request.ChannelId);
        return MapToDto(channel);
    }

    public async Task<List<StateChannelDto>> GetChannelsForUserAsync(string walletAddress)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var normalized = walletAddress.ToLower();

        var channels = await connection.QueryAsync<Entities.StateChannel.StateChannel>(@"
            SELECT * FROM ""StateChannels""
            WHERE (""Participant0"" = @Address OR ""Participant1"" = @Address)
              AND ""Status"" NOT IN ('Closed', 'Withdrawn')
            ORDER BY ""Created"" DESC",
            new { Address = normalized });

        return channels.Select(MapToDto).ToList();
    }

    public async Task<StateChannelDto?> GetChannelAsync(string channelId)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var channel = await connection.QueryFirstOrDefaultAsync<Entities.StateChannel.StateChannel>(@"
            SELECT * FROM ""StateChannels"" WHERE ""ChannelId"" = @ChannelId",
            new { ChannelId = channelId });

        return channel == null ? null : MapToDto(channel);
    }

    public async Task<StateChannelDto> TopUpChannelAsync(string channelId, decimal amount)
    {
        using var connection = new NpgsqlConnection(_connectionString);

        var rowsAffected = await connection.ExecuteAsync(@"
            UPDATE ""StateChannels""
            SET ""Allocation0"" = ""Allocation0"" + @Amount, ""Changed"" = @Changed
            WHERE ""ChannelId"" = @ChannelId AND ""Status"" = 'Open'",
            new { ChannelId = channelId, Amount = amount, Changed = DateTime.UtcNow });

        if (rowsAffected == 0)
            throw new Common.Exceptions.BusinessException("SC-400", "Channel not found or not open");

        var channel = await connection.QueryFirstAsync<Entities.StateChannel.StateChannel>(@"
            SELECT * FROM ""StateChannels"" WHERE ""ChannelId"" = @ChannelId",
            new { ChannelId = channelId });

        return MapToDto(channel);
    }

    public async Task<List<SignedStateDto>> GetChannelStatesAsync(string channelId)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var states = await connection.QueryAsync<Entities.StateChannel.SignedState>(@"
            SELECT * FROM ""SignedStates"" WHERE ""ChannelId"" = @ChannelId ORDER BY ""TurnNum""",
            new { ChannelId = channelId });

        return states.Select(s => new SignedStateDto
        {
            Id = s.Id,
            ChannelId = s.ChannelId,
            TurnNum = s.TurnNum,
            Allocation0 = s.Allocation0,
            Allocation1 = s.Allocation1,
            IsFinal = s.IsFinal,
            AppDataJson = s.AppDataJson,
            Signature0 = s.Signature0,
            Signature1 = s.Signature1,
            ChunkIndex = s.ChunkIndex,
            ChunkHash = s.ChunkHash,
            StateType = s.StateType,
            Created = s.Created
        }).ToList();
    }

    public async Task<SignedStateDto> SubmitSignedStateAsync(SubmitSignedStateRequest request)
    {
        if (string.IsNullOrEmpty(request.ChannelId))
            throw new Common.Exceptions.BusinessException("SC-400", "ChannelId is required");
        if (string.IsNullOrEmpty(request.Signature0) || string.IsNullOrEmpty(request.Signature1))
            throw new Common.Exceptions.BusinessException("SC-400", "Both signatures are required");

        using var connection = new NpgsqlConnection(_connectionString);

        // Verify channel exists
        var channel = await connection.QueryFirstOrDefaultAsync<Entities.StateChannel.StateChannel>(@"
            SELECT * FROM ""StateChannels"" WHERE ""ChannelId"" = @ChannelId",
            new { request.ChannelId });

        if (channel == null)
            throw new Common.Exceptions.BusinessException("SC-404", "Channel not found");

        // Upsert: if a state with the same channelId+turnNum exists, update it; otherwise insert
        var existing = await connection.QueryFirstOrDefaultAsync<Entities.StateChannel.SignedState>(@"
            SELECT * FROM ""SignedStates"" WHERE ""ChannelId"" = @ChannelId AND ""TurnNum"" = @TurnNum",
            new { request.ChannelId, request.TurnNum });

        Guid stateId;
        DateTime created;

        if (existing != null)
        {
            stateId = existing.Id;
            created = existing.Created;
            await connection.ExecuteAsync(@"
                UPDATE ""SignedStates""
                SET ""Allocation0"" = @Allocation0, ""Allocation1"" = @Allocation1,
                    ""IsFinal"" = @IsFinal, ""AppDataJson"" = @AppDataJson,
                    ""Signature0"" = @Signature0, ""Signature1"" = @Signature1,
                    ""ChunkIndex"" = @ChunkIndex, ""ChunkHash"" = @ChunkHash, ""StateType"" = @StateType
                WHERE ""Id"" = @Id",
                new
                {
                    Id = stateId,
                    Allocation0 = decimal.Parse(request.Allocation0),
                    Allocation1 = decimal.Parse(request.Allocation1),
                    request.IsFinal,
                    request.AppDataJson,
                    request.Signature0,
                    request.Signature1,
                    request.ChunkIndex,
                    request.ChunkHash,
                    request.StateType
                });
        }
        else
        {
            stateId = Guid.NewGuid();
            created = DateTime.UtcNow;
            await connection.ExecuteAsync(@"
                INSERT INTO ""SignedStates""
                (""Id"", ""ChannelId"", ""TurnNum"", ""Allocation0"", ""Allocation1"",
                 ""IsFinal"", ""AppDataJson"", ""Signature0"", ""Signature1"",
                 ""ChunkIndex"", ""ChunkHash"", ""StateType"", ""Created"")
                VALUES
                (@Id, @ChannelId, @TurnNum, @Allocation0, @Allocation1,
                 @IsFinal, @AppDataJson, @Signature0, @Signature1,
                 @ChunkIndex, @ChunkHash, @StateType, @Created)",
                new
                {
                    Id = stateId,
                    request.ChannelId,
                    request.TurnNum,
                    Allocation0 = decimal.Parse(request.Allocation0),
                    Allocation1 = decimal.Parse(request.Allocation1),
                    request.IsFinal,
                    request.AppDataJson,
                    request.Signature0,
                    request.Signature1,
                    request.ChunkIndex,
                    request.ChunkHash,
                    request.StateType,
                    Created = created
                });
        }

        // Update channel's latest turn number if this state is newer
        if (request.TurnNum > channel.LatestTurnNum)
        {
            await connection.ExecuteAsync(@"
                UPDATE ""StateChannels""
                SET ""LatestTurnNum"" = @TurnNum, ""Changed"" = @Changed
                WHERE ""ChannelId"" = @ChannelId",
                new { request.ChannelId, request.TurnNum, Changed = DateTime.UtcNow });
        }

        _logger.LogInformation("Signed state submitted for channel {ChannelId}, turnNum {TurnNum}",
            request.ChannelId, request.TurnNum);

        return new SignedStateDto
        {
            Id = stateId,
            ChannelId = request.ChannelId,
            TurnNum = request.TurnNum,
            Allocation0 = decimal.Parse(request.Allocation0),
            Allocation1 = decimal.Parse(request.Allocation1),
            IsFinal = request.IsFinal,
            AppDataJson = request.AppDataJson,
            Signature0 = request.Signature0,
            Signature1 = request.Signature1,
            ChunkIndex = request.ChunkIndex,
            ChunkHash = request.ChunkHash,
            StateType = request.StateType,
            Created = created
        };
    }

    public async Task<List<VirtualEscrowDto>> GetPurchasesForSellerAsync(string sellerAddress)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var escrows = await connection.QueryAsync<Entities.StateChannel.VirtualEscrow>(@"
            SELECT * FROM ""VirtualEscrows"" WHERE ""SellerAddress"" = @Address ORDER BY ""Created"" DESC",
            new { Address = sellerAddress.ToLower() });

        return escrows.Select(MapToEscrowDto).ToList();
    }

    public async Task<List<VirtualEscrowDto>> GetPurchasesForBuyerAsync(string buyerAddress)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var escrows = await connection.QueryAsync<Entities.StateChannel.VirtualEscrow>(@"
            SELECT * FROM ""VirtualEscrows"" WHERE ""BuyerAddress"" = @Address ORDER BY ""Created"" DESC",
            new { Address = buyerAddress.ToLower() });

        return escrows.Select(MapToEscrowDto).ToList();
    }

    public async Task<VirtualEscrowDto> ProposePurchaseAsync(ProposePurchaseRequest request)
    {
        var purchaseId = Guid.NewGuid().ToString("N");

        var escrow = new Entities.StateChannel.VirtualEscrow
        {
            Id = Guid.NewGuid(),
            PurchaseId = purchaseId,
            BuyerChannelId = request.BuyerChannelId,
            SellerChannelId = "",
            DatasetId = request.DatasetId,
            BuyerAddress = "", // filled from channel participant0
            SellerAddress = request.SellerAddress.ToLower(),
            Price = request.Price,
            HashLock = request.HashLock,
            Status = "Proposed",
            TimeoutAt = DateTime.UtcNow.AddHours(24),
            Created = DateTime.UtcNow
        };

        // Resolve buyer address from channel
        using var connection = new NpgsqlConnection(_connectionString);
        var channel = await connection.QueryFirstOrDefaultAsync<Entities.StateChannel.StateChannel>(@"
            SELECT * FROM ""StateChannels"" WHERE ""ChannelId"" = @ChannelId",
            new { ChannelId = request.BuyerChannelId });

        if (channel != null)
        {
            escrow.BuyerAddress = channel.Participant0;
        }

        await connection.ExecuteAsync(@"
            INSERT INTO ""VirtualEscrows""
            (""Id"", ""PurchaseId"", ""BuyerChannelId"", ""SellerChannelId"", ""DatasetId"",
             ""BuyerAddress"", ""SellerAddress"", ""Price"", ""HashLock"", ""Status"",
             ""TimeoutAt"", ""Created"")
            VALUES
            (@Id, @PurchaseId, @BuyerChannelId, @SellerChannelId, @DatasetId,
             @BuyerAddress, @SellerAddress, @Price, @HashLock, @Status,
             @TimeoutAt, @Created)",
            escrow);

        _logger.LogInformation("Purchase proposed: {PurchaseId} for dataset {DatasetId}",
            purchaseId, request.DatasetId);

        return MapToEscrowDto(escrow);
    }

    public async Task<VirtualEscrowDto> AcceptPurchaseAsync(AcceptPurchaseRequest request)
    {
        using var connection = new NpgsqlConnection(_connectionString);

        var rowsAffected = await connection.ExecuteAsync(@"
            UPDATE ""VirtualEscrows""
            SET ""Status"" = 'Accepted', ""HashLock"" = @HashLock, ""MagnetUri"" = @MagnetUri, ""Changed"" = @Changed
            WHERE ""PurchaseId"" = @PurchaseId AND ""Status"" = 'Proposed'",
            new
            {
                request.PurchaseId,
                request.HashLock,
                request.MagnetUri,
                Changed = DateTime.UtcNow
            });

        if (rowsAffected == 0)
            throw new Common.Exceptions.BusinessException("SC-400", "Purchase not found or not in Proposed status");

        var escrow = await connection.QueryFirstAsync<Entities.StateChannel.VirtualEscrow>(@"
            SELECT * FROM ""VirtualEscrows"" WHERE ""PurchaseId"" = @PurchaseId",
            new { request.PurchaseId });

        _logger.LogInformation("Purchase accepted: {PurchaseId}", request.PurchaseId);

        return MapToEscrowDto(escrow);
    }

    public async Task<VirtualEscrowDto?> GetPurchaseByIdAsync(string purchaseId)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var escrow = await connection.QueryFirstOrDefaultAsync<Entities.StateChannel.VirtualEscrow>(@"
            SELECT * FROM ""VirtualEscrows"" WHERE ""PurchaseId"" = @PurchaseId",
            new { PurchaseId = purchaseId });

        return escrow == null ? null : MapToEscrowDto(escrow);
    }

    public async Task<VirtualEscrowDto?> SettlePurchaseAsync(string channelId, string buyerPayout, string sellerPayout)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync();

        // Find the VirtualEscrow linked to this channel
        var escrow = await connection.QueryFirstOrDefaultAsync<Entities.StateChannel.VirtualEscrow>(@"
            SELECT * FROM ""VirtualEscrows"" WHERE ""BuyerChannelId"" = @ChannelId
            ORDER BY ""Created"" DESC LIMIT 1",
            new { ChannelId = channelId });

        if (escrow == null)
        {
            _logger.LogWarning("SettlePurchase: No VirtualEscrow found for channel {ChannelId}", channelId);
            return null;
        }

        // Idempotent: skip if already settled
        if (escrow.Status == "Settled")
        {
            _logger.LogInformation("SettlePurchase: Escrow {PurchaseId} already settled, skipping", escrow.PurchaseId);
            return MapToEscrowDto(escrow);
        }

        // Calculate seller earnings from sellerPayout (in wei)
        // Convert from wei to ETH (divide by 1e18)
        var sellerWei = System.Numerics.BigInteger.Parse(sellerPayout);
        var earnedEth = (decimal)sellerWei / 1_000_000_000_000_000_000m;

        if (earnedEth <= 0)
        {
            _logger.LogWarning("SettlePurchase: Seller earned 0 for escrow {PurchaseId}, marking settled anyway", escrow.PurchaseId);
        }

        using var transaction = await connection.BeginTransactionAsync();
        try
        {
            // 1. Update VirtualEscrow status and price
            await connection.ExecuteAsync(@"
                UPDATE ""VirtualEscrows""
                SET ""Status"" = 'Settled', ""Price"" = @Price, ""Changed"" = @Changed
                WHERE ""Id"" = @Id",
                new { Id = escrow.Id, Price = earnedEth, Changed = DateTime.UtcNow },
                transaction);

            // 2. Find seller's UserId from their wallet address
            var sellerWallet = await connection.QueryFirstOrDefaultAsync<Guid?>(@"
                SELECT ""UserId"" FROM ""UserWallets"" WHERE LOWER(""WalletAddress"") = @Address",
                new { Address = escrow.SellerAddress.ToLower() },
                transaction);

            // 3. Find buyer's UserId from their wallet address
            var buyerWallet = await connection.QueryFirstOrDefaultAsync<Guid?>(@"
                SELECT ""UserId"" FROM ""UserWallets"" WHERE LOWER(""WalletAddress"") = @Address",
                new { Address = escrow.BuyerAddress.ToLower() },
                transaction);

            if (sellerWallet.HasValue && earnedEth > 0)
            {
                Guid sellerUserId = sellerWallet.Value;

                // 4. Create TokenTransaction "earn" for seller
                await connection.ExecuteAsync(@"
                    INSERT INTO ""TokenTransactions""
                    (""Id"", ""UserId"", ""Amount"", ""Type"", ""RelatedTxId"", ""Created"")
                    VALUES (@Id, @UserId, @Amount, 'earn', @RelatedTxId, @Created)",
                    new
                    {
                        Id = Guid.NewGuid(),
                        UserId = sellerUserId,
                        Amount = earnedEth,
                        RelatedTxId = escrow.Id,
                        Created = DateTime.UtcNow
                    },
                    transaction);

                // 5. Update seller's wallet balance
                await connection.ExecuteAsync(@"
                    UPDATE ""UserWallets""
                    SET ""Balance"" = ""Balance"" + @Amount, ""Changed"" = @Changed
                    WHERE ""UserId"" = @UserId",
                    new { Amount = earnedEth, UserId = sellerUserId, Changed = DateTime.UtcNow },
                    transaction);

                _logger.LogInformation(
                    "SettlePurchase: Credited {Amount} ETH to seller {SellerAddress} (userId={UserId})",
                    earnedEth, escrow.SellerAddress, sellerUserId);
            }

            if (buyerWallet.HasValue && earnedEth > 0)
            {
                Guid buyerUserId = buyerWallet.Value;

                // 6. Create TokenTransaction "spend" for buyer
                await connection.ExecuteAsync(@"
                    INSERT INTO ""TokenTransactions""
                    (""Id"", ""UserId"", ""Amount"", ""Type"", ""RelatedTxId"", ""Created"")
                    VALUES (@Id, @UserId, @Amount, 'spend', @RelatedTxId, @Created)",
                    new
                    {
                        Id = Guid.NewGuid(),
                        UserId = buyerUserId,
                        Amount = -earnedEth,
                        RelatedTxId = escrow.Id,
                        Created = DateTime.UtcNow
                    },
                    transaction);
            }

            // 7. Create AuditLog entry
            var auditUserId = sellerWallet.HasValue ? sellerWallet.Value : Guid.Empty;
            await connection.ExecuteAsync(@"
                INSERT INTO ""AuditLogs""
                (""Id"", ""UserId"", ""ActionType"", ""Details"", ""DatasetId"", ""Created"")
                VALUES (@Id, @UserId, @ActionType, @Details, @DatasetId, @Created)",
                new
                {
                    Id = Guid.NewGuid(),
                    UserId = auditUserId,
                    ActionType = "PurchaseSettled",
                    Details = $"Purchase {escrow.PurchaseId} settled: {earnedEth} ETH to seller {escrow.SellerAddress} via channel {channelId}",
                    DatasetId = escrow.DatasetId,
                    Created = DateTime.UtcNow
                },
                transaction);

            await transaction.CommitAsync();

            _logger.LogInformation(
                "SettlePurchase: Successfully settled purchase {PurchaseId} for {Amount} ETH",
                escrow.PurchaseId, earnedEth);

            // Re-fetch the updated escrow
            var updated = await connection.QueryFirstAsync<Entities.StateChannel.VirtualEscrow>(@"
                SELECT * FROM ""VirtualEscrows"" WHERE ""Id"" = @Id",
                new { Id = escrow.Id });

            return MapToEscrowDto(updated);
        }
        catch (Exception ex)
        {
            await transaction.RollbackAsync();
            _logger.LogError(ex, "SettlePurchase: Failed to settle purchase {PurchaseId}", escrow.PurchaseId);
            throw;
        }
    }

    private static VirtualEscrowDto MapToEscrowDto(Entities.StateChannel.VirtualEscrow escrow) => new()
    {
        Id = escrow.Id,
        PurchaseId = escrow.PurchaseId,
        BuyerChannelId = escrow.BuyerChannelId,
        SellerChannelId = escrow.SellerChannelId,
        DatasetId = escrow.DatasetId,
        DatasetName = escrow.DatasetName,
        BuyerAddress = escrow.BuyerAddress,
        SellerAddress = escrow.SellerAddress,
        Price = escrow.Price,
        HashLock = escrow.HashLock,
        SecretPreimage = escrow.SecretPreimage,
        Status = escrow.Status,
        MagnetUri = escrow.MagnetUri,
        TimeoutAt = escrow.TimeoutAt,
        Created = escrow.Created
    };

    private static StateChannelDto MapToDto(Entities.StateChannel.StateChannel channel) => new()
    {
        Id = channel.Id,
        ChannelId = channel.ChannelId,
        Participant0 = channel.Participant0,
        Participant1 = channel.Participant1,
        ChannelNonce = channel.ChannelNonce,
        Allocation0 = channel.Allocation0.ToString("0"),
        Allocation1 = channel.Allocation1.ToString("0"),
        LatestTurnNum = channel.LatestTurnNum,
        Status = channel.Status,
        ChannelType = channel.ChannelType,
        OpenTxHash = channel.OpenTxHash,
        CloseTxHash = channel.CloseTxHash,
        Created = channel.Created
    };
}
