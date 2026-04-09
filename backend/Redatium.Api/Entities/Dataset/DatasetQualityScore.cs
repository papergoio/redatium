namespace Redatium.Api.Entities.Dataset;

public class DatasetQualityScore
{
    public Guid Id { get; set; }
    public Guid DatasetId { get; set; }
    public decimal Score { get; set; }
    public string? Details { get; set; }
    public DateTime Created { get; set; }
    public DateTime? Changed { get; set; }
}
