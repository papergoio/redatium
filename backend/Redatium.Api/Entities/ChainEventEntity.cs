namespace Redatium.Api.Entities;

public class ChainEventEntity
{
    public long Id { get; set; }
    public string ChannelId { get; set; } = string.Empty;
    public string EventType { get; set; } = string.Empty;
    public long BlockNumber { get; set; }
    public string TxHash { get; set; } = string.Empty;
    public string Payload { get; set; } = "{}"; // JSON string
    public DateTime CreatedAt { get; set; }
}
