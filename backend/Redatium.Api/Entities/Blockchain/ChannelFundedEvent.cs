using Nethereum.ABI.FunctionEncoding.Attributes;
using System.Numerics;

namespace Redatium.Api.Entities.Blockchain;

[Event("ChannelFunded")]
public class ChannelFundedEvent : IEventDTO
{
    [Parameter("bytes32", "channelId", 1, true)]
    public byte[] ChannelId { get; set; } = Array.Empty<byte>();

    [Parameter("address", "funder", 2, true)]
    public string Funder { get; set; } = string.Empty;

    [Parameter("uint256", "amount", 3, false)]
    public BigInteger Amount { get; set; }
}
