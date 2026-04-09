namespace Redatium.Api.DTOs.DataSharingRequest;

public class DataSharingRequestDto
{
    public Guid Id { get; set; }
    public Guid RequestorId { get; set; }
    public Guid OwnerId { get; set; }
    public Guid DatasetId { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? Purpose { get; set; }
    public DateTime Created { get; set; }
    public DateTime? Changed { get; set; }

    // Additional fields from joined tables
    public string? DatasetName { get; set; }
    public string? DatasetType { get; set; }
    public decimal? Price { get; set; }
    public string? OwnerUsername { get; set; }
    public string? RequestorUsername { get; set; }

    // P2P Transfer fields
    public string? MagnetUri { get; set; }
    public string? TransferStatus { get; set; }
    public DateTime? SeedingStartedAt { get; set; }
    public DateTime? DownloadCompletedAt { get; set; }

    // Escrow fields
    public string? HashLock { get; set; }
    public string? EscrowTxHash { get; set; }
    public string? EscrowSecret { get; set; }
    public string? EscrowState { get; set; }
    public DateTime? EscrowExpiry { get; set; }
    public DateTime? BuyerConfirmedAt { get; set; }
    public string? ClaimTxHash { get; set; }
}
