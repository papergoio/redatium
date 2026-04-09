namespace Redatium.Api.Entities.StateChannel;

public class ChannelChallenge
{
    public Guid Id { get; set; }
    public string ChannelId { get; set; } = string.Empty;
    public string ChallengerAddress { get; set; } = string.Empty;
    public long TurnNum { get; set; }
    public string StateHash { get; set; } = string.Empty;
    public DateTime ChallengeExpiry { get; set; }
    public decimal GriefingDeposit { get; set; }
    public bool Resolved { get; set; }
    public string? ResolutionType { get; set; }
    public string? ResolutionTxHash { get; set; }
    public DateTime Created { get; set; }
    public DateTime? Changed { get; set; }
}
