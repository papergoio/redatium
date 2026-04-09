using Microsoft.AspNetCore.SignalR;

namespace Redatium.Api.Hubs;

public class TransferHub : Hub
{
    private readonly ILogger<TransferHub> _logger;

    public TransferHub(ILogger<TransferHub> logger)
    {
        _logger = logger;
    }

    // Peer discovery — both parties join a group keyed by channelId
    public async Task JoinChannel(string channelId)
    {
        await Groups.AddToGroupAsync(Context.ConnectionId, channelId);
        _logger.LogInformation("Client {ConnectionId} joined channel {ChannelId}", Context.ConnectionId, channelId);
        // Notify other participants
        await Clients.OthersInGroup(channelId).SendAsync("PeerJoined", Context.ConnectionId);
    }

    public async Task LeaveChannel(string channelId)
    {
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, channelId);
        _logger.LogInformation("Client {ConnectionId} left channel {ChannelId}", Context.ConnectionId, channelId);
        await Clients.OthersInGroup(channelId).SendAsync("PeerLeft", Context.ConnectionId);
    }

    // WebRTC signaling relay
    public async Task RelaySignaling(string channelId, string signalingData)
    {
        await Clients.OthersInGroup(channelId).SendAsync("SignalingMessage", Context.ConnectionId, signalingData);
    }

    // Chain event notifications (called by BlockchainEventListenerService via IHubContext)
    // These are defined as static helper methods for the service to call:
    public static async Task NotifyChallengeRaised(IHubContext<TransferHub> hubContext, string channelId, ulong turnNum, ulong expiry)
    {
        await hubContext.Clients.Group(channelId).SendAsync("ChallengeRaised", new { channelId, turnNum, expiry });
    }

    public static async Task NotifyChallengeResponded(IHubContext<TransferHub> hubContext, string channelId, ulong turnNum)
    {
        await hubContext.Clients.Group(channelId).SendAsync("ChallengeResponded", new { channelId, turnNum });
    }

    public static async Task NotifyChannelFinalized(IHubContext<TransferHub> hubContext, string channelId, string sellerBalance, string buyerBalance)
    {
        await hubContext.Clients.Group(channelId).SendAsync("ChannelFinalized", new { channelId, sellerBalance, buyerBalance });
    }

    public override async Task OnConnectedAsync()
    {
        _logger.LogInformation("Transfer client connected: {ConnectionId}", Context.ConnectionId);
        await base.OnConnectedAsync();
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        _logger.LogInformation("Transfer client disconnected: {ConnectionId}", Context.ConnectionId);
        await base.OnDisconnectedAsync(exception);
    }
}
