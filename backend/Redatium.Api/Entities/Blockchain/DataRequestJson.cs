using System.Text.Json.Serialization;

namespace Redatium.Api.Entities.Blockchain;

/// <summary>
/// Represents the JSON data structure for data sharing requests stored on blockchain
/// </summary>
public class DataRequestJson
{
    /// <summary>
    /// Type of request (e.g., "data-request-ask")
    /// </summary>
    [JsonPropertyName("type")]
    public string Type { get; set; } = string.Empty;

    /// <summary>
    /// Unix timestamp when request was created
    /// </summary>
    [JsonPropertyName("timestamp")]
    public long Timestamp { get; set; }

    /// <summary>
    /// Ethereum wallet address of the requestor
    /// </summary>
    [JsonPropertyName("requestorId")]
    public string RequestorId { get; set; } = string.Empty;

    /// <summary>
    /// Number of datasets in the request
    /// </summary>
    [JsonPropertyName("datasetCount")]
    public int DatasetCount { get; set; }

    /// <summary>
    /// Array of datasets being requested
    /// </summary>
    [JsonPropertyName("datasets")]
    public List<DataRequestDataset> Datasets { get; set; } = new();
}

/// <summary>
/// Represents a single dataset in a data sharing request
/// </summary>
public class DataRequestDataset
{
    /// <summary>
    /// Dataset unique identifier
    /// </summary>
    [JsonPropertyName("datasetId")]
    public string DatasetId { get; set; } = string.Empty;

    /// <summary>
    /// Dataset owner's user ID
    /// </summary>
    [JsonPropertyName("ownerId")]
    public string OwnerId { get; set; } = string.Empty;

    /// <summary>
    /// Type of dataset (e.g., "Behavioral Data")
    /// </summary>
    [JsonPropertyName("type")]
    public string Type { get; set; } = string.Empty;

    /// <summary>
    /// Human-readable name of the dataset
    /// </summary>
    [JsonPropertyName("name")]
    public string Name { get; set; } = string.Empty;
}
