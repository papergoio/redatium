using System.Text.Json.Serialization;

namespace Redatium.Api.Entities.Blockchain;

/// <summary>
/// Represents the JSON data structure for data-approve-rejected events stored on blockchain
/// </summary>
public class DataRequestDeclineJson
{
    /// <summary>
    /// Type of request (should be "data-approve-rejected")
    /// </summary>
    [JsonPropertyName("type")]
    public string Type { get; set; } = string.Empty;

    /// <summary>
    /// DataSharingRequest ID (GUID)
    /// </summary>
    [JsonPropertyName("requestId")]
    public string RequestId { get; set; } = string.Empty;

    /// <summary>
    /// Ethereum wallet address of the dataset owner
    /// </summary>
    [JsonPropertyName("ownerId")]
    public string OwnerId { get; set; } = string.Empty;

    /// <summary>
    /// Unix timestamp when request was rejected
    /// </summary>
    [JsonPropertyName("timestamp")]
    public long Timestamp { get; set; }
}
