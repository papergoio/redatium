namespace Redatium.Api.Entities.Blockchain;

/// <summary>
/// Represents the persistent blockchain synchronization state for event listeners.
/// Tracks the last processed block per contract type to prevent missing events during downtime.
/// </summary>
public class BlockchainSyncState
{
    /// <summary>
    /// Unique identifier for the sync state record
    /// </summary>
    public Guid Id { get; set; }

    /// <summary>
    /// Type of contract being tracked.
    /// Values: 'data_transactions', 'data_requests', 'registrations', 'transactions_started'
    /// </summary>
    public string ContractType { get; set; } = string.Empty;

    /// <summary>
    /// The last block number that was fully processed and persisted to database.
    /// Event listener will resume from (LastProcessedBlock + 1) after restart.
    /// </summary>
    public long LastProcessedBlock { get; set; }

    /// <summary>
    /// The last block with required confirmations (CurrentBlock - RequiredConfirmations).
    /// Only events from confirmed blocks are processed to avoid chain reorganization issues.
    /// </summary>
    public long LastConfirmedBlock { get; set; }

    /// <summary>
    /// Number of block confirmations required before processing events.
    /// Default: 12 blocks (~3 minutes on Ethereum mainnet).
    /// </summary>
    public int RequiredConfirmations { get; set; }

    /// <summary>
    /// Timestamp when this sync state record was created
    /// </summary>
    public DateTime Created { get; set; }

    /// <summary>
    /// Timestamp when this sync state was last updated (null if never updated)
    /// </summary>
    public DateTime? Changed { get; set; }
}