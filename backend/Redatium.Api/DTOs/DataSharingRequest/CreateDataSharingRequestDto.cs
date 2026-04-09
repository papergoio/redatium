namespace Redatium.Api.DTOs.DataSharingRequest;

public class CreateDataSharingRequestDto
{
    /// <summary>
    /// Optional. If not provided, will be auto-populated from current user context
    /// </summary>
    public Guid? RequestorId { get; set; }
    public Guid OwnerId { get; set; }
    public Guid DatasetId { get; set; }
    public string? Purpose { get; set; }
}
