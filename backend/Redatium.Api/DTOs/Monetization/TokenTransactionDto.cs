namespace Redatium.Api.DTOs.Monetization;

public class TokenTransactionDto
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public decimal Amount { get; set; }
    public string Type { get; set; } = string.Empty;
    public Guid? RelatedTxId { get; set; }
    public DateTime Created { get; set; }
    public DateTime? Changed { get; set; }
}
