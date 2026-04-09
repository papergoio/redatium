namespace Redatium.Api.Entities.StateChannel;

public class StateChannel
{
    public Guid Id { get; set; }
    public string ChannelId { get; set; } = string.Empty;
    public string Participant0 { get; set; } = string.Empty;
    public string Participant1 { get; set; } = string.Empty;
    public long ChannelNonce { get; set; }
    public decimal Allocation0 { get; set; }
    public decimal Allocation1 { get; set; }
    public long LatestTurnNum { get; set; }
    public string Status { get; set; } = "Open";
    public string ChannelType { get; set; } = string.Empty;
    public Guid? UserId { get; set; }
    public string? OpenTxHash { get; set; }
    public string? CloseTxHash { get; set; }
    public DateTime Created { get; set; }
    public DateTime? Changed { get; set; }
}
