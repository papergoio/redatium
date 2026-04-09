namespace Redatium.Api.Entities.Dataset;

public class DatasetField
{
    public Guid Id { get; set; }
    public Guid DatasetId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string DataType { get; set; } = string.Empty;
    public string? Description { get; set; }
    public DateTime Created { get; set; }
    public DateTime? Changed { get; set; }
}
