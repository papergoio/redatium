namespace Redatium.Api.Entities.Monetization;

/// <summary>
/// Represents monetization settings for a dataset
/// </summary>
public class MonetizationSettings
{
    /// <summary>
    /// Unique identifier for this monetization setting
    /// </summary>
    public Guid Id { get; set; }

    /// <summary>
    /// User/Owner ID who set the monetization
    /// </summary>
    public Guid UserId { get; set; }

    /// <summary>
    /// Dataset ID that this monetization applies to
    /// </summary>
    public Guid DatasetId { get; set; }

    /// <summary>
    /// Price for accessing the dataset
    /// </summary>
    public decimal Price { get; set; }

    /// <summary>
    /// Additional preferences stored as JSON (monetization type, currency, etc.)
    /// </summary>
    public string? Preferences { get; set; }

    /// <summary>
    /// When this monetization setting was created
    /// </summary>
    public DateTime Created { get; set; }

    /// <summary>
    /// When this monetization setting was last changed
    /// </summary>
    public DateTime? Changed { get; set; }
}
