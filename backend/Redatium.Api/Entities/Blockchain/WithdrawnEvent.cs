using Nethereum.ABI.FunctionEncoding.Attributes;
using System.Numerics;

namespace Redatium.Api.Entities.Blockchain;

/// <summary>
/// Maps to DataTransferAdjudicator's FundsWithdrawn event.
/// Renamed from Withdrawn to match the new contract.
/// </summary>
[Event("FundsWithdrawn")]
public class FundsWithdrawnEvent : IEventDTO
{
    [Parameter("bytes32", "channelId", 1, true)]
    public byte[] ChannelId { get; set; } = Array.Empty<byte>();

    [Parameter("address", "participant", 2, true)]
    public string Participant { get; set; } = string.Empty;

    [Parameter("uint256", "amount", 3, false)]
    public BigInteger Amount { get; set; }
}
