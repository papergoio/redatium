namespace Redatium.Api.DTOs.StateChannel;

public class StateChannelDto
{
    public Guid Id { get; set; }
    public string ChannelId { get; set; } = string.Empty;
    public string Participant0 { get; set; } = string.Empty;
    public string Participant1 { get; set; } = string.Empty;
    public long ChannelNonce { get; set; }
    public string Allocation0 { get; set; } = "0";
    public string Allocation1 { get; set; } = "0";
    public long LatestTurnNum { get; set; }
    public string Status { get; set; } = string.Empty;
    public string ChannelType { get; set; } = string.Empty;
    public string? OpenTxHash { get; set; }
    public string? CloseTxHash { get; set; }
    public DateTime Created { get; set; }
}

public class SignedStateDto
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
    public string StateType { get; set; } = "GAME";
    public DateTime Created { get; set; }
}

public class VirtualEscrowDto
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
    public string Status { get; set; } = string.Empty;
    public string? MagnetUri { get; set; }
    public DateTime? TimeoutAt { get; set; }
    public DateTime Created { get; set; }
}

public class ChallengeDto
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
    public DateTime Created { get; set; }
}
