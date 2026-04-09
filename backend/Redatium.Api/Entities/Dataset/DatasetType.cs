namespace Redatium.Api.Entities.Dataset;

public class DatasetType
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string MachineName { get; set; } = string.Empty;
    public string? Description { get; set; }
    public DateTime Created { get; set; }
    public DateTime? Changed { get; set; }
}
