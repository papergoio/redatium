namespace Redatium.Api.DTOs.StateChannel;

public class OpenChannelRequest
{
    public string CounterpartyAddress { get; set; } = string.Empty;
    public decimal DepositAmountEth { get; set; }
    public string ChannelType { get; set; } = string.Empty;
}

public class CooperativeCloseRequest
{
    public string ChannelId { get; set; } = string.Empty;
    public decimal FinalAllocation0 { get; set; }
    public decimal FinalAllocation1 { get; set; }
    public string Signature0 { get; set; } = string.Empty;
    public string Signature1 { get; set; } = string.Empty;
}

public class ProposeStateRequest
{
    public string ChannelId { get; set; } = string.Empty;
    public long TurnNum { get; set; }
    public decimal Allocation0 { get; set; }
    public decimal Allocation1 { get; set; }
    public bool IsFinal { get; set; }
    public string? AppDataJson { get; set; }
    public string Signature { get; set; } = string.Empty;
}

public class ProposePurchaseRequest
{
    public string BuyerChannelId { get; set; } = string.Empty;
    public Guid DatasetId { get; set; }
    public string SellerAddress { get; set; } = string.Empty;
    public Guid? OwnerId { get; set; }
    public decimal Price { get; set; }
    public string PriceEth { get; set; } = string.Empty;
    public string HashLock { get; set; } = string.Empty;
}

public class AcceptPurchaseRequest
{
    public string PurchaseId { get; set; } = string.Empty;
    public string HashLock { get; set; } = string.Empty;
    public string MagnetUri { get; set; } = string.Empty;
}

public class RevealSecretRequest
{
    public string PurchaseId { get; set; } = string.Empty;
    public string SecretPreimage { get; set; } = string.Empty;
}

public class CashOutRequest
{
    public string ChannelId { get; set; } = string.Empty;
}

public class SubmitSignedStateRequest
{
    public string ChannelId { get; set; } = string.Empty;
    public long TurnNum { get; set; }
    public string Allocation0 { get; set; } = "0";
    public string Allocation1 { get; set; } = "0";
    public bool IsFinal { get; set; }
    public string? AppDataJson { get; set; }
    public string Signature0 { get; set; } = string.Empty;
    public string Signature1 { get; set; } = string.Empty;
    public int ChunkIndex { get; set; }
    public string? ChunkHash { get; set; }
    public string StateType { get; set; } = "GAME"; // PRE_FUND_SETUP, POST_FUND_SETUP, GAME, CONCLUDE
}

public class SettlePurchaseRequest
{
    public string ChannelId { get; set; } = string.Empty;
    public string BuyerPayout { get; set; } = "0";
    public string SellerPayout { get; set; } = "0";
}
