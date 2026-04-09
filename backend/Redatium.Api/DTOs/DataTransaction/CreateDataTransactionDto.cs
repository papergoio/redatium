namespace Redatium.Api.DTOs.DataTransaction;

public class CreateDataTransactionDto
{
    public Guid BuyerId { get; set; }
    public Guid SellerId { get; set; }
    public Guid DatasetId { get; set; }
    public decimal Amount { get; set; }
}
