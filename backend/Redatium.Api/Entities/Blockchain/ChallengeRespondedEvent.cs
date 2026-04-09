using Nethereum.ABI.FunctionEncoding.Attributes;
using System.Numerics;

namespace Redatium.Api.Entities.Blockchain;

[Event("ChallengeResponded")]
public class ChallengeRespondedEvent : IEventDTO
{
    [Parameter("bytes32", "channelId", 1, true)]
    public byte[] ChannelId { get; set; } = Array.Empty<byte>();

    [Parameter("uint256", "responseTurnNum", 2, false)]
    public BigInteger ResponseTurnNum { get; set; }
}
