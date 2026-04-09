using Redatium.Api.Entities.Blockchain;

namespace Redatium.Api.Repositories;

/// <summary>
/// Repository interface for managing blockchain synchronization state.
/// Provides methods to track and update the last processed block per contract type.
/// </summary>
public interface IBlockchainSyncRepository
{
    /// <summary>
    /// Gets the sync state for a specific contract type.
    /// </summary>
    /// <param name="contractType">Type of contract (e.g., 'data_transactions', 'data_requests')</param>
    /// <returns>The sync state record, or null if not found</returns>
    Task<BlockchainSyncState?> GetSyncStateAsync(string contractType);

    /// <summary>
    /// Updates the last processed block for a specific contract type.
    /// Also updates the LastConfirmedBlock and Changed timestamp.
    /// </summary>
    /// <param name="contractType">Type of contract</param>
    /// <param name="lastProcessedBlock">New last processed block number</param>
    /// <param name="lastConfirmedBlock">New last confirmed block number (with confirmations)</param>
    /// <returns>True if update successful, false otherwise</returns>
    Task<bool> UpdateLastProcessedBlockAsync(string contractType, long lastProcessedBlock, long lastConfirmedBlock);

    /// <summary>
    /// Creates a new sync state record for a contract type if it doesn't exist.
    /// </summary>
    /// <param name="contractType">Type of contract</param>
    /// <param name="startFromBlock">Initial block number to start from (default: 0)</param>
    /// <param name="requiredConfirmations">Number of confirmations required (default: 12)</param>
    /// <returns>The created sync state record</returns>
    Task<BlockchainSyncState> CreateSyncStateAsync(string contractType, long startFromBlock = 0, int requiredConfirmations = 12);

    /// <summary>
    /// Gets all sync states for all contract types.
    /// Useful for monitoring and dashboard purposes.
    /// </summary>
    /// <returns>List of all sync state records</returns>
    Task<List<BlockchainSyncState>> GetAllSyncStatesAsync();
}
