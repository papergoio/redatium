namespace Redatium.Api.DTOs.Dataset;

public class BrowseDatasetDto
{
    // ===== BASE DATASET INFORMATION =====
    /// <summary>
    /// Unique identifier for the dataset
    /// </summary>
    public Guid Id { get; set; }

    /// <summary>
    /// User ID of the dataset owner (data seller)
    /// </summary>
    public Guid OwnerId { get; set; }

    /// <summary>
    /// Username of the dataset owner
    /// </summary>
    public string? OwnerUsername { get; set; }

    /// <summary>
    /// Name of the dataset
    /// </summary>
    public string Name { get; set; } = string.Empty;

    /// <summary>
    /// Description of the dataset
    /// </summary>
    public string? Description { get; set; }

    /// <summary>
    /// Dataset type name (e.g., "Bank Accounts", "Health Records")
    /// </summary>
    public string? Type { get; set; }

    /// <summary>
    /// Machine-readable type name (e.g., "bank", "health")
    /// </summary>
    public string? TypeMachineName { get; set; }

    /// <summary>
    /// When the dataset was created
    /// </summary>
    public DateTime Created { get; set; }

    /// <summary>
    /// Data quality score (0-100)
    /// </summary>
    public decimal? QualityScore { get; set; }


    // ===== MARKETPLACE-SPECIFIC FIELDS =====
    /// <summary>
    /// Average rating from buyer feedback (1-5 stars)
    /// Calculated from DatasetFeedback table
    /// Null if no ratings yet
    /// </summary>
    public decimal? AverageRating { get; set; }

    /// <summary>
    /// Price per record in tokens (from MonetizationSettings)
    /// Null if not monetized
    /// </summary>
    public decimal? Price { get; set; }

    /// <summary>
    /// Total number of completed sales (from DataTransactions)
    /// </summary>
    public int TotalSales { get; set; }
}
