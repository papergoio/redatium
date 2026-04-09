using Nethereum.ABI.FunctionEncoding.Attributes;
using System.Numerics;

namespace Redatium.Api.Entities.Blockchain;

[Event("ChannelOpened")]
public class ChannelOpenedEvent : IEventDTO
{
    [Parameter("bytes32", "channelId", 1, true)]
    public byte[] ChannelId { get; set; } = Array.Empty<byte>();

    [Parameter("address", "participant0", 2, true)]
    public string Participant0 { get; set; } = string.Empty;

    [Parameter("address", "participant1", 3, true)]
    public string Participant1 { get; set; } = string.Empty;

    [Parameter("uint256", "amount0", 4, false)]
    public BigInteger Amount0 { get; set; }

    [Parameter("uint256", "amount1", 5, false)]
    public BigInteger Amount1 { get; set; }

    [Parameter("uint256", "channelNonce", 6, false)]
    public BigInteger ChannelNonce { get; set; }
}
