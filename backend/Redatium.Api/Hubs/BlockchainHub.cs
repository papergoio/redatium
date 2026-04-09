using Microsoft.AspNetCore.SignalR;

namespace Redatium.Api.Hubs;

/// <summary>
/// SignalR hub for real-time blockchain event notifications.
/// Clients join a group named by their wallet address to receive targeted notifications.
/// </summary>
public class BlockchainHub : Hub
{
    private readonly ILogger<BlockchainHub> _logger;

    public BlockchainHub(ILogger<BlockchainHub> logger)
    {
        _logger = logger;
    }

    /// <summary>
    /// Called by clients to subscribe to events for a specific wallet address.
    /// Adds the connection to a group named by the lowercase wallet address.
    /// </summary>
    public async Task SubscribeToWallet(string walletAddress)
    {
        if (string.IsNullOrEmpty(walletAddress) || !walletAddress.StartsWith("0x"))
        {
            _logger.LogWarning("Invalid wallet address for subscription: {Address}", walletAddress);
            return;
        }

        var normalizedAddress = walletAddress.ToLowerInvariant();
        await Groups.AddToGroupAsync(Context.ConnectionId, normalizedAddress);
        _logger.LogInformation("Client {ConnectionId} subscribed to wallet {Address}",
            Context.ConnectionId, normalizedAddress);
    }

    /// <summary>
    /// Called by clients to unsubscribe from wallet events.
    /// </summary>
    public async Task UnsubscribeFromWallet(string walletAddress)
    {
        var normalizedAddress = walletAddress.ToLowerInvariant();
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, normalizedAddress);
        _logger.LogInformation("Client {ConnectionId} unsubscribed from wallet {Address}",
            Context.ConnectionId, normalizedAddress);
    }

    /// <summary>
    /// Client proposes a new off-chain state. Hub validates, countersigns, and broadcasts.
    /// </summary>
    public async Task ProposeState(string channelId, string signedStateJson)
    {
        _logger.LogInformation("State proposed on channel {ChannelId} by {ConnectionId}",
            channelId, Context.ConnectionId);

        // State validation and countersigning is handled P2P via WebRTC
        // via the controller. This method broadcasts the result to channel participants.
        await Clients.Group(channelId).SendAsync("StateProposed", new { channelId, signedStateJson });
    }

    public override async Task OnConnectedAsync()
    {
        _logger.LogInformation("Client connected: {ConnectionId}", Context.ConnectionId);
        await base.OnConnectedAsync();
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        _logger.LogInformation("Client disconnected: {ConnectionId}", Context.ConnectionId);
        await base.OnDisconnectedAsync(exception);
    }
}
