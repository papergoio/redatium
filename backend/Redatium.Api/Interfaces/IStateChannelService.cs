using Redatium.Api.DTOs.StateChannel;

namespace Redatium.Api.Interfaces;

public interface IStateChannelService
{
    Task<StateChannelDto> OpenChannelAsync(OpenChannelRequest request);
    Task<StateChannelDto> CooperativeCloseAsync(CooperativeCloseRequest request);
    Task<List<StateChannelDto>> GetChannelsForUserAsync(string walletAddress);
    Task<StateChannelDto?> GetChannelAsync(string channelId);
    Task<StateChannelDto> TopUpChannelAsync(string channelId, decimal amount);
    Task<List<SignedStateDto>> GetChannelStatesAsync(string channelId);
    Task<SignedStateDto> SubmitSignedStateAsync(SubmitSignedStateRequest request);
    Task<List<VirtualEscrowDto>> GetPurchasesForSellerAsync(string sellerAddress);
    Task<List<VirtualEscrowDto>> GetPurchasesForBuyerAsync(string buyerAddress);
    Task<VirtualEscrowDto> ProposePurchaseAsync(ProposePurchaseRequest request);
    Task<VirtualEscrowDto> AcceptPurchaseAsync(AcceptPurchaseRequest request);
    Task<VirtualEscrowDto?> GetPurchaseByIdAsync(string purchaseId);
    Task<VirtualEscrowDto?> SettlePurchaseAsync(string channelId, string buyerPayout, string sellerPayout);
}
