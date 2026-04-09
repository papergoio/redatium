namespace Redatium.Api.Entities.Dataset;

public class Dataset
{
    public Guid Id { get; set; }
    public Guid OwnerId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public Guid? DatasetTypeId { get; set; }
    public string? SourceInfo { get; set; }
    public decimal? QualityScore { get; set; }
    public string Status { get; set; } = "active";
    public DateTime? DeletedAt { get; set; }
    public string? BlockchainDeletionTx { get; set; }
    public DateTime Created { get; set; }
    public DateTime? Changed { get; set; }

    // Navigation property
    public DatasetType? DatasetType { get; set; }
}
