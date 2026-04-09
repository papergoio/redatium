namespace Redatium.Api.Entities.StateChannel;

public class SignedState
{
    public Guid Id { get; set; }
    public string ChannelId { get; set; } = string.Empty;
    public long TurnNum { get; set; }
    public decimal Allocation0 { get; set; }
    public decimal Allocation1 { get; set; }
    public bool IsFinal { get; set; }
    public string? AppDataJson { get; set; }
    public string? Signature0 { get; set; }
    public string? Signature1 { get; set; }
    public int ChunkIndex { get; set; }
    public string? ChunkHash { get; set; }
    public string StateType { get; set; } = "GAME"; // PRE_FUND_SETUP, POST_FUND_SETUP, GAME, CONCLUDE
    public DateTime Created { get; set; }
}
