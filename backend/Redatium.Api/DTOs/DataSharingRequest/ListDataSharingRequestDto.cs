namespace Redatium.Api.DTOs.DataSharingRequest;

public class ListDataSharingRequestDto
{
    public int PageLimit { get; set; }
    public int PageOffset { get; set; }
    public string? SortField { get; set; }
    public string? SortOrder { get; set; }
    public string? Status { get; set; }
    public Guid? RequestorId { get; set; }
    public Guid? OwnerId { get; set; }
}
