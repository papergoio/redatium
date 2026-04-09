namespace Redatium.Api.DTOs.Dataset;

public class BrowseDatasetRequestDto
{
    // ===== PAGINATION =====
    /// <summary>
    /// Number of records to return per page (default: 20)
    /// </summary>
    public int PageLimit { get; set; } = 20;

    /// <summary>
    /// Number of records to skip (for pagination)
    /// </summary>
    public int PageOffset { get; set; } = 0;


    // ===== FILTERS =====
    /// <summary>
    /// Filter by dataset type ID (from DatasetTypes table)
    /// Null = no filter (show all types)
    /// </summary>
    public Guid? DatasetTypeId { get; set; }

    /// <summary>
    /// Minimum average rating (1-5 stars)
    /// Example: MinRating = 4 means show datasets with rating >= 4
    /// Null = no rating filter
    /// </summary>
    public int? MinRating { get; set; }

    /// <summary>
    /// Filter datasets created on or after this date
    /// Null = no start date filter
    /// </summary>
    public DateTime? CreatedFrom { get; set; }

    /// <summary>
    /// Filter datasets created on or before this date
    /// Null = no end date filter
    /// </summary>
    public DateTime? CreatedTo { get; set; }

    /// <summary>
    /// Search term for filtering by name or description
    /// Null = no search filter
    /// </summary>
    public string? SearchTerm { get; set; }


    // ===== SORTING =====
    /// <summary>
    /// Field to sort by: "created", "name", "rating", "price", "quality"
    /// Default: "created"
    /// </summary>
    public string SortField { get; set; } = "created";

    /// <summary>
    /// Sort order: "asc" (ascending) or "desc" (descending)
    /// Default: "desc"
    /// </summary>
    public string SortOrder { get; set; } = "desc";
}
