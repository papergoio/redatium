using System.Text.Json.Serialization;

namespace Redatium.Api.Entities.Blockchain;

/// <summary>
/// Represents the JSON data structure for data-sharing-delete events stored on blockchain
/// </summary>
public class DataSharingDeleteJson
{
    /// <summary>
    /// Type of event (should be "data-sharing-delete")
    /// </summary>
    [JsonPropertyName("type")]
    public string Type { get; set; } = string.Empty;

    /// <summary>
    /// Data identifier from blockchain (e.g., "nbg-combined-1762105761224")
    /// Used to locate the dataset to delete
    /// </summary>
    [JsonPropertyName("dataId")]
    public string DataId { get; set; } = string.Empty;

    /// <summary>
    /// Bank identifier code (e.g., "nbg")
    /// </summary>
    [JsonPropertyName("bankId")]
    public string BankId { get; set; } = string.Empty;

    /// <summary>
    /// Full name of the bank (e.g., "National Bank of Greece")
    /// </summary>
    [JsonPropertyName("bankName")]
    public string BankName { get; set; } = string.Empty;

    /// <summary>
    /// ISO 8601 timestamp when the data was originally submitted
    /// </summary>
    [JsonPropertyName("originalSubmittedAt")]
    public string OriginalSubmittedAt { get; set; } = string.Empty;

    /// <summary>
    /// Unix timestamp when the deletion was requested
    /// </summary>
    [JsonPropertyName("deletedAt")]
    public long DeletedAt { get; set; }

    /// <summary>
    /// Blockchain transaction hash of the original data submission
    /// </summary>
    [JsonPropertyName("originalTransactionHash")]
    public string OriginalTransactionHash { get; set; } = string.Empty;
}
