namespace Redatium.Api.DTOs.Monetization;

public class CreateTokenTransactionDto
{
    public Guid UserId { get; set; }
    public decimal Amount { get; set; }
    public string Type { get; set; } = string.Empty;
    public Guid? RelatedTxId { get; set; }
}
