namespace Redatium.Api.DTOs.Dataset;

public class DatasetTypeDto
{
    /// <summary>
    /// Dataset type unique identifier
    /// </summary>
    public Guid Id { get; set; }

    /// <summary>
    /// Human-readable name (e.g., "Bank Accounts")
    /// </summary>
    public string Name { get; set; } = string.Empty;

    /// <summary>
    /// Machine-readable name (e.g., "bank")
    /// </summary>
    public string MachineName { get; set; } = string.Empty;

    /// <summary>
    /// Description of the dataset type
    /// </summary>
    public string? Description { get; set; }
}
