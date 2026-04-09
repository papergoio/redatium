using Nethereum.ABI.FunctionEncoding.Attributes;
using System.Numerics;

namespace Redatium.Api.Entities.Blockchain;

[Event("ChallengeRefuted")]
public class ChallengeRefutedEvent : IEventDTO
{
    [Parameter("bytes32", "channelId", 1, true)]
    public byte[] ChannelId { get; set; } = Array.Empty<byte>();

    [Parameter("uint256", "refutationTurnNum", 2, false)]
    public BigInteger RefutationTurnNum { get; set; }
}
