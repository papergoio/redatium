using Nethereum.ABI.FunctionEncoding.Attributes;
using System.Numerics;

namespace Redatium.Api.Entities.Blockchain;

/// <summary>
/// Represents the DataTransactionRecorded event from the SolidusDataMarketplace smart contract
/// </summary>
[Event("DataTransactionRecorded")]
public class DataTransactionRecordedEvent : IEventDTO
{
    /// <summary>
    /// Unique transaction identifier (indexed)
    /// </summary>
    [Parameter("bytes32", "transactionId", 1, true)]
    public byte[] TransactionId { get; set; } = Array.Empty<byte>();

    /// <summary>
    /// SHA256 hash of dataset metadata (indexed)
    /// </summary>
    [Parameter("bytes32", "datasetHash", 2, true)]
    public byte[] DatasetHash { get; set; } = Array.Empty<byte>();

    /// <summary>
    /// Data consumer's wallet address (indexed)
    /// </summary>
    [Parameter("address", "buyer", 3, true)]
    public string Buyer { get; set; } = string.Empty;

    /// <summary>
    /// Data owner's wallet address
    /// </summary>
    [Parameter("address", "seller", 4, false)]
    public string Seller { get; set; } = string.Empty;

    /// <summary>
    /// Transaction amount in wei
    /// </summary>
    [Parameter("uint256", "amount", 5, false)]
    public BigInteger Amount { get; set; }

    /// <summary>
    /// Block timestamp when transaction was recorded
    /// </summary>
    [Parameter("uint256", "timestamp", 6, false)]
    public BigInteger Timestamp { get; set; }

    /// <summary>
    /// User's nonce at time of transaction
    /// </summary>
    [Parameter("uint256", "nonce", 7, false)]
    public BigInteger Nonce { get; set; }
}
