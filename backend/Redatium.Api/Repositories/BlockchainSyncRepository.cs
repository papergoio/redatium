using Dapper;
using Npgsql;
using Redatium.Api.Entities.Blockchain;

namespace Redatium.Api.Repositories;

/// <summary>
/// Repository implementation for managing blockchain synchronization state using Dapper and PostgreSQL.
/// </summary>
public class BlockchainSyncRepository : IBlockchainSyncRepository
{
    private readonly string _connectionString;
    private readonly ILogger<BlockchainSyncRepository> _logger;

    public BlockchainSyncRepository(IConfiguration configuration, ILogger<BlockchainSyncRepository> logger)
    {
        _connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("Connection string 'DefaultConnection' not found.");
        _logger = logger;
    }

    /// <inheritdoc />
    public async Task<BlockchainSyncState?> GetSyncStateAsync(string contractType)
    {
        try
        {
            using var connection = new NpgsqlConnection(_connectionString);

            var sql = @"
                SELECT ""Id"", ""ContractType"", ""LastProcessedBlock"", ""LastConfirmedBlock"",
                       ""RequiredConfirmations"", ""Created"", ""Changed""
                FROM ""BlockchainSyncState""
                WHERE ""ContractType"" = @ContractType";

            var result = await connection.QueryFirstOrDefaultAsync<BlockchainSyncState>(sql, new { ContractType = contractType });

            if (result == null)
            {
                _logger.LogWarning("Sync state not found for contract type: {ContractType}", contractType);
            }

            return result;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting sync state for contract type: {ContractType}", contractType);
            throw;
        }
    }

    /// <inheritdoc />
    public async Task<bool> UpdateLastProcessedBlockAsync(string contractType, long lastProcessedBlock, long lastConfirmedBlock)
    {
        try
        {
            using var connection = new NpgsqlConnection(_connectionString);

            var sql = @"
                UPDATE ""BlockchainSyncState""
                SET ""LastProcessedBlock"" = @LastProcessedBlock,
                    ""LastConfirmedBlock"" = @LastConfirmedBlock,
                    ""Changed"" = @Changed
                WHERE ""ContractType"" = @ContractType";

            var rowsAffected = await connection.ExecuteAsync(sql, new
            {
                ContractType = contractType,
                LastProcessedBlock = lastProcessedBlock,
                LastConfirmedBlock = lastConfirmedBlock,
                Changed = DateTime.UtcNow
            });

            if (rowsAffected == 0)
            {
                _logger.LogWarning(
                    "No rows updated for contract type: {ContractType}. Block: {Block}",
                    contractType, lastProcessedBlock
                );
                return false;
            }

            _logger.LogDebug(
                "Updated sync state for {ContractType}: LastProcessedBlock={LastProcessedBlock}, LastConfirmedBlock={LastConfirmedBlock}",
                contractType, lastProcessedBlock, lastConfirmedBlock
            );

            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating sync state for contract type: {ContractType}", contractType);
            throw;
        }
    }

    /// <inheritdoc />
    public async Task<BlockchainSyncState> CreateSyncStateAsync(string contractType, long startFromBlock = 0, int requiredConfirmations = 12)
    {
        try
        {
            using var connection = new NpgsqlConnection(_connectionString);

            var syncState = new BlockchainSyncState
            {
                Id = Guid.NewGuid(),
                ContractType = contractType,
                LastProcessedBlock = startFromBlock,
                LastConfirmedBlock = startFromBlock,
                RequiredConfirmations = requiredConfirmations,
                Created = DateTime.UtcNow,
                Changed = null
            };

            var sql = @"
                INSERT INTO ""BlockchainSyncState""
                (""Id"", ""ContractType"", ""LastProcessedBlock"", ""LastConfirmedBlock"",
                 ""RequiredConfirmations"", ""Created"", ""Changed"")
                VALUES
                (@Id, @ContractType, @LastProcessedBlock, @LastConfirmedBlock,
                 @RequiredConfirmations, @Created, @Changed)
                ON CONFLICT (""ContractType"") DO NOTHING
                RETURNING ""Id"", ""ContractType"", ""LastProcessedBlock"", ""LastConfirmedBlock"",
                          ""RequiredConfirmations"", ""Created"", ""Changed""";

            var result = await connection.QueryFirstOrDefaultAsync<BlockchainSyncState>(sql, syncState);

            // If conflict occurred, return existing record
            if (result == null)
            {
                _logger.LogWarning(
                    "Sync state already exists for contract type: {ContractType}. Returning existing record.",
                    contractType
                );
                return (await GetSyncStateAsync(contractType))!;
            }

            _logger.LogInformation(
                "Created new sync state for contract type: {ContractType}, starting from block {Block}",
                contractType, startFromBlock
            );

            return result;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error creating sync state for contract type: {ContractType}", contractType);
            throw;
        }
    }

    /// <inheritdoc />
    public async Task<List<BlockchainSyncState>> GetAllSyncStatesAsync()
    {
        try
        {
            using var connection = new NpgsqlConnection(_connectionString);

            var sql = @"
                SELECT ""Id"", ""ContractType"", ""LastProcessedBlock"", ""LastConfirmedBlock"",
                       ""RequiredConfirmations"", ""Created"", ""Changed""
                FROM ""BlockchainSyncState""
                ORDER BY ""ContractType""";

            var results = await connection.QueryAsync<BlockchainSyncState>(sql);

            return results.ToList();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting all sync states");
            throw;
        }
    }
}
