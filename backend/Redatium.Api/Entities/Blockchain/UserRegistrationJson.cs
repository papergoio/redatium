using System.Text.Json.Serialization;

namespace Redatium.Api.Entities.Blockchain;

/// <summary>
/// Represents the JSON data structure for user registration events stored on blockchain
/// </summary>
public class UserRegistrationJson
{
    /// <summary>
    /// Type of event (should be "register")
    /// </summary>
    [JsonPropertyName("type")]
    public string Type { get; set; } = string.Empty;

    /// <summary>
    /// Ethereum wallet address being registered
    /// </summary>
    [JsonPropertyName("address")]
    public string Address { get; set; } = string.Empty;

    /// <summary>
    /// Unix timestamp when registration occurred
    /// </summary>
    [JsonPropertyName("timestamp")]
    public long Timestamp { get; set; }
}
