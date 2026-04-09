namespace Redatium.Api.DTOs.Monetization;

public class ListTokenTransactionRequestDto
{
    public int PageLimit { get; set; }
    public int PageOffset { get; set; }
    public string? SortField { get; set; }
    public string? SortOrder { get; set; }
    public string? SearchTerm { get; set; }
    public string? TransactionType { get; set; }
}
