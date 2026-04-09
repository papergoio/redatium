using Nethereum.ABI.FunctionEncoding.Attributes;
using System.Numerics;

namespace Redatium.Api.Entities.Blockchain;

[Event("ChallengePlayed")]
public class ChallengePlayedEvent : IEventDTO
{
    [Parameter("bytes32", "channelId", 1, true)]
    public byte[] ChannelId { get; set; } = Array.Empty<byte>();

    [Parameter("uint256", "turnNum", 2, false)]
    public BigInteger TurnNum { get; set; }

    [Parameter("uint256", "endTime", 3, false)]
    public BigInteger EndTime { get; set; }
}
