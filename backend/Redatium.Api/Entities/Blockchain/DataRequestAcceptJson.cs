using System.Text.Json.Serialization;

namespace Redatium.Api.Entities.Blockchain;

/// <summary>
/// Represents the JSON data structure for data-approve-accepted events stored on blockchain
/// </summary>
public class DataRequestAcceptJson
{
    /// <summary>
    /// Type of request (should be "data-approve-accepted")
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
    /// Unix timestamp when request was accepted
    /// </summary>
    [JsonPropertyName("timestamp")]
    public long Timestamp { get; set; }
}
