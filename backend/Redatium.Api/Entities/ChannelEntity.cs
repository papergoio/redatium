namespace Redatium.Api.Entities;

public class ChannelEntity
{
    public string ChannelId { get; set; } = string.Empty;
    public string SellerAddress { get; set; } = string.Empty;
    public string BuyerAddress { get; set; } = string.Empty;
    public string DatasetId { get; set; } = string.Empty;
    public int TotalChunks { get; set; }
    public string PricePerChunk { get; set; } = "0"; // stored as string for large numbers
    public int ChallengeDuration { get; set; }
    public string Status { get; set; } = "open";
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}
