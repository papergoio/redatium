using System.Text.Json.Serialization;

namespace Redatium.Api.Entities.Blockchain;

/// <summary>
/// Represents the JSON data structure for data-sharing-submit events stored on blockchain
/// </summary>
public class DataSharingSubmitJson
{
    /// <summary>
    /// Type of event (should be "data-sharing-submit")
    /// </summary>
    [JsonPropertyName("type")]
    public string Type { get; set; } = string.Empty;

    /// <summary>
    /// Data identifier from blockchain (e.g., "nbg-combined-1762103598759")
    /// This is stored in Dataset.SourceInfo for lookup purposes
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
    /// Number of bank accounts included in this data submission
    /// </summary>
    [JsonPropertyName("accountCount")]
    public int AccountCount { get; set; }

    /// <summary>
    /// Total number of transactions in the submitted data
    /// </summary>
    [JsonPropertyName("totalTransactions")]
    public int TotalTransactions { get; set; }

    /// <summary>
    /// Monetization settings for this data submission
    /// </summary>
    [JsonPropertyName("monetization")]
    public DataSharingMonetization? Monetization { get; set; }

    /// <summary>
    /// Source identifier for non-banking data (e.g., "health-connect")
    /// </summary>
    [JsonPropertyName("sourceId")]
    public string? SourceId { get; set; }

    /// <summary>
    /// Human-readable source name (e.g., "Health Connect")
    /// </summary>
    [JsonPropertyName("sourceName")]
    public string? SourceName { get; set; }

    /// <summary>
    /// List of data types included (for health data, e.g., ["Steps", "HeartRate"])
    /// </summary>
    [JsonPropertyName("dataTypes")]
    public List<string>? DataTypes { get; set; }

    /// <summary>
    /// Total number of records in the submission (for health data)
    /// </summary>
    [JsonPropertyName("totalRecords")]
    public int? TotalRecords { get; set; }

    /// <summary>
    /// Unix timestamp when data was submitted
    /// </summary>
    [JsonPropertyName("timestamp")]
    public long Timestamp { get; set; }
}

/// <summary>
/// Represents monetization settings within a data-sharing-submit event
/// </summary>
public class DataSharingMonetization
{
    /// <summary>
    /// Whether monetization is enabled for this dataset
    /// </summary>
    [JsonPropertyName("enabled")]
    public bool Enabled { get; set; }

    /// <summary>
    /// Type of monetization (e.g., "one-time", "recurring")
    /// </summary>
    [JsonPropertyName("type")]
    public string Type { get; set; } = string.Empty;

    /// <summary>
    /// Price for accessing this dataset
    /// </summary>
    [JsonPropertyName("price")]
    public decimal Price { get; set; }

    /// <summary>
    /// Currency symbol (e.g., "¢", "$", "€")
    /// </summary>
    [JsonPropertyName("currency")]
    public string Currency { get; set; } = string.Empty;
}
