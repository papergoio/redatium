using Nethereum.ABI.FunctionEncoding.Attributes;
using System.Numerics;

namespace Redatium.Api.Entities.Blockchain;

/// <summary>
/// Represents the RedatiumStored event from the RedatiumRegistry smart contract
/// </summary>
[Event("RedatiumStored")]
public class RedatiumStoredEvent : IEventDTO
{
    /// <summary>
    /// Address that submitted the data (indexed)
    /// </summary>
    [Parameter("address", "sender", 1, true)]
    public string Sender { get; set; } = string.Empty;

    /// <summary>
    /// Block timestamp when data was stored (indexed)
    /// </summary>
    [Parameter("uint256", "timestamp", 2, true)]
    public BigInteger Timestamp { get; set; }

    /// <summary>
    /// Type identifier (always "redatium")
    /// </summary>
    [Parameter("string", "dataType", 3, false)]
    public string DataType { get; set; } = string.Empty;

    /// <summary>
    /// JSON string data being stored
    /// </summary>
    [Parameter("string", "jsonData", 4, false)]
    public string JsonData { get; set; } = string.Empty;
}
