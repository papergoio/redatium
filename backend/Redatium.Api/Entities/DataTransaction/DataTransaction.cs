namespace Redatium.Api.Entities.DataTransaction;

public class DataTransaction
{
    public Guid Id { get; set; }
    public Guid BuyerId { get; set; }
    public Guid SellerId { get; set; }
    public Guid DatasetId { get; set; }
    public decimal Amount { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? BlockchainTx { get; set; }
    public DateTime Created { get; set; }
    public DateTime? Changed { get; set; }
}
