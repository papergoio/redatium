namespace Redatium.Api.DTOs.Dataset;

public class ListDatasetRequestDto
{
    public int PageLimit { get; set; }
    public int PageOffset { get; set; }
    public string? SortField { get; set; }
    public string? SortOrder { get; set; }
    public string? SearchTerm { get; set; }
    public Guid? DatasetTypeId { get; set; }
}
