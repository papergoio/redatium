using Nethereum.ABI.FunctionEncoding.Attributes;
using System.Numerics;

namespace Redatium.Api.Entities.Blockchain;

/// <summary>
/// Maps to DataTransferAdjudicator's ChannelConcluded event.
/// Renamed from ChannelFinalized to match the new contract.
/// </summary>
[Event("ChannelConcluded")]
public class ChannelConcludedEvent : IEventDTO
{
    [Parameter("bytes32", "channelId", 1, true)]
    public byte[] ChannelId { get; set; } = Array.Empty<byte>();

    [Parameter("uint256", "buyerPayout", 2, false)]
    public BigInteger BuyerPayout { get; set; }

    [Parameter("uint256", "sellerPayout", 3, false)]
    public BigInteger SellerPayout { get; set; }
}
