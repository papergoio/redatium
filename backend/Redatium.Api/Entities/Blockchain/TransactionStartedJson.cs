using System.Text.Json.Serialization;

namespace Redatium.Api.Entities.Blockchain;

/// <summary>
/// Represents the JSON data structure for transaction-started events stored on blockchain
/// </summary>
public class TransactionStartedJson
{
    /// <summary>
    /// Type of event (should be "transaction-started")
    /// </summary>
    [JsonPropertyName("type")]
    public string Type { get; set; } = string.Empty;

    /// <summary>
    /// Unix timestamp when transaction started
    /// </summary>
    [JsonPropertyName("timestamp")]
    public long Timestamp { get; set; }

    /// <summary>
    /// Request/Transaction ID (GUID)
    /// </summary>
    [JsonPropertyName("requestId")]
    public string RequestId { get; set; } = string.Empty;

    /// <summary>
    /// Ethereum wallet address of the requestor/buyer
    /// </summary>
    [JsonPropertyName("requestorId")]
    public string RequestorId { get; set; } = string.Empty;

    /// <summary>
    /// Owner ID (GUID)
    /// </summary>
    [JsonPropertyName("ownerId")]
    public string OwnerId { get; set; } = string.Empty;

    /// <summary>
    /// Dataset ID (GUID)
    /// </summary>
    [JsonPropertyName("datasetId")]
    public string DatasetId { get; set; } = string.Empty;

    /// <summary>
    /// Type of dataset (e.g., "Behavioral Data")
    /// </summary>
    [JsonPropertyName("datasetType")]
    public string DatasetType { get; set; } = string.Empty;

    /// <summary>
    /// Name of the dataset
    /// </summary>
    [JsonPropertyName("datasetName")]
    public string DatasetName { get; set; } = string.Empty;

    /// <summary>
    /// Price of the transaction
    /// </summary>
    [JsonPropertyName("price")]
    public decimal Price { get; set; }

    /// <summary>
    /// Status of the transaction (e.g., "approved")
    /// </summary>
    [JsonPropertyName("status")]
    public string Status { get; set; } = string.Empty;
}
