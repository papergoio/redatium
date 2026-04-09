namespace Redatium.Api.Entities.StateChannel;

public class VirtualEscrow
{
    public Guid Id { get; set; }
    public string PurchaseId { get; set; } = string.Empty;
    public string BuyerChannelId { get; set; } = string.Empty;
    public string SellerChannelId { get; set; } = string.Empty;
    public Guid? DatasetId { get; set; }
    public string? DatasetName { get; set; }
    public string BuyerAddress { get; set; } = string.Empty;
    public string SellerAddress { get; set; } = string.Empty;
    public decimal Price { get; set; }
    public string HashLock { get; set; } = string.Empty;
    public string? SecretPreimage { get; set; }
    public string Status { get; set; } = "Proposed";
    public string? MagnetUri { get; set; }
    public DateTime? TimeoutAt { get; set; }
    public long? TurnNumProposed { get; set; }
    public long? TurnNumClaimed { get; set; }
    public DateTime Created { get; set; }
    public DateTime? Changed { get; set; }
}
