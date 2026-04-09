namespace Redatium.Api.DTOs.Dataset;

public class CreateDatasetDto
{
    public Guid OwnerId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public Guid? DatasetTypeId { get; set; }
    public string? SourceInfo { get; set; }
    public decimal? QualityScore { get; set; }
}
