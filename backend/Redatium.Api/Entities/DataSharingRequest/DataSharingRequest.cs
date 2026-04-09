namespace Redatium.Api.Entities.DataSharingRequest;

public class DataSharingRequest
{
    public Guid Id { get; set; }
    public Guid RequestorId { get; set; }
    public Guid OwnerId { get; set; }
    public Guid DatasetId { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? Purpose { get; set; }
    public DateTime Created { get; set; }
    public DateTime? Changed { get; set; }

    // P2P Transfer fields
    public string? MagnetUri { get; set; }
    public string? TransferStatus { get; set; } // null/seeding/downloading/completed
    public DateTime? SeedingStartedAt { get; set; }
    public DateTime? DownloadCompletedAt { get; set; }

    // Escrow fields
    public string? HashLock { get; set; }
    public string? EscrowTxHash { get; set; }
    public decimal? Price { get; set; }
    public string? SecretHash { get; set; }
    public string? EscrowSecret { get; set; }
    public string? EscrowState { get; set; } // null/pending/claimed/refunded
    public string? ClaimTxHash { get; set; }
    public string? RefundTxHash { get; set; }
    public DateTime? EscrowExpiry { get; set; }
    public DateTime? BuyerConfirmedAt { get; set; }
}
