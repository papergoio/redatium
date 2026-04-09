namespace Redatium.Api.DTOs.DataTransaction;

public class DataTransactionDto
{
    public Guid Id { get; set; }
    public Guid BuyerId { get; set; }
    public Guid SellerId { get; set; }
    public Guid DatasetId { get; set; }
    public string? DatasetName { get; set; }
    public string? DatasetType { get; set; }
    public decimal Amount { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? BlockchainTx { get; set; }
    public DateTime Created { get; set; }
    public DateTime? Changed { get; set; }
    public string? BuyerUsername { get; set; }
    public string? SellerUsername { get; set; }
}
