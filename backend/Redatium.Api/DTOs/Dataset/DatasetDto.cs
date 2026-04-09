namespace Redatium.Api.DTOs.Dataset;

public class DatasetDto
{
    public Guid Id { get; set; }
    public Guid OwnerId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public Guid? DatasetTypeId { get; set; }
    public string? Type { get; set; }  // DatasetType.Name
    public string? TypeMachineName { get; set; }  // DatasetType.MachineName
    public string? SourceInfo { get; set; }
    public decimal? QualityScore { get; set; }
    public DateTime Created { get; set; }
    public DateTime? Changed { get; set; }
}
