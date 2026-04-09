namespace Redatium.Api.DTOs.DataTransaction;

public class ListDataTransactionRequestDto
{
    public int PageLimit { get; set; }
    public int PageOffset { get; set; }
    public string? SortField { get; set; }
    public string? SortOrder { get; set; }
    public string? SearchTerm { get; set; }
    public string? Status { get; set; }
    public Guid? DatasetId { get; set; }
}
