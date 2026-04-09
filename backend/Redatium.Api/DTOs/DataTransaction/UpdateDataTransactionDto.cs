namespace Redatium.Api.DTOs.DataTransaction;

public class UpdateDataTransactionDto
{
    public Guid Id { get; set; }
    public Guid? BuyerId { get; set; }
    public Guid? SellerId { get; set; }
    public Guid? DatasetId { get; set; }
    public decimal? Amount { get; set; }
    public string? Status { get; set; }
    public string? BlockchainTx { get; set; }
}
