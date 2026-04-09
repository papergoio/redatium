using Microsoft.AspNetCore.Mvc;
using Redatium.Api.Common;
using Redatium.Api.DTOs.StateChannel;
using Redatium.Api.Interfaces;

namespace Redatium.Api.Controllers;

[ApiController]
[Route("api/statechannel")]
public class StateChannelController : ControllerBase
{
    private readonly IStateChannelService _stateChannelService;

    public StateChannelController(
        IStateChannelService stateChannelService)
    {
        _stateChannelService = stateChannelService;
    }

    [HttpGet("{channelId}")]
    public async Task<IActionResult> GetChannel(string channelId)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _stateChannelService.GetChannelAsync(channelId);
        });

        if (response.Payload == null)
        {
            return NotFound(new Response<string>
            {
                Payload = null,
                Exception = new ResponseException
                {
                    Code = "SC-404",
                    Description = "State channel not found"
                }
            });
        }

        return Ok(response);
    }

    [HttpGet("user/{walletAddress}")]
    public async Task<IActionResult> GetUserChannels(string walletAddress)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _stateChannelService.GetChannelsForUserAsync(walletAddress);
        });
        return Ok(response);
    }

    [HttpPost("close")]
    public async Task<IActionResult> CloseChannel([FromBody] Request<CooperativeCloseRequest> request)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _stateChannelService.CooperativeCloseAsync(request.Payload!);
        });
        return Ok(response);
    }

    [HttpGet("{channelId}/states")]
    public async Task<IActionResult> GetChannelStates(string channelId)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _stateChannelService.GetChannelStatesAsync(channelId);
        });
        return Ok(response);
    }

    [HttpPost("{channelId}/states")]
    public async Task<IActionResult> SubmitSignedState(string channelId, [FromBody] Request<SubmitSignedStateRequest> request)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            // Ensure the channelId in the URL matches the request body
            if (request.Payload != null)
                request.Payload.ChannelId = channelId;

            return await _stateChannelService.SubmitSignedStateAsync(request.Payload!);
        });
        return Ok(response);
    }

    [HttpGet("purchases/seller/{address}")]
    public async Task<IActionResult> GetPurchasesForSeller(string address)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _stateChannelService.GetPurchasesForSellerAsync(address);
        });
        return Ok(response);
    }

    [HttpGet("purchases/buyer/{address}")]
    public async Task<IActionResult> GetPurchasesForBuyer(string address)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _stateChannelService.GetPurchasesForBuyerAsync(address);
        });
        return Ok(response);
    }

    [HttpPost("purchase/propose")]
    public async Task<IActionResult> ProposePurchase([FromBody] Request<ProposePurchaseRequest> request)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _stateChannelService.ProposePurchaseAsync(request.Payload!);
        });
        return Ok(response);
    }

    [HttpPost("purchase/accept")]
    public async Task<IActionResult> AcceptPurchase([FromBody] Request<AcceptPurchaseRequest> request)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _stateChannelService.AcceptPurchaseAsync(request.Payload!);
        });
        return Ok(response);
    }

    [HttpPost("settle-purchase")]
    public async Task<IActionResult> SettlePurchase([FromBody] Request<SettlePurchaseRequest> request)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _stateChannelService.SettlePurchaseAsync(
                request.Payload!.ChannelId,
                request.Payload!.BuyerPayout,
                request.Payload!.SellerPayout);
        });

        if (response.Payload == null)
        {
            return NotFound(new Response<string>
            {
                Payload = null,
                Exception = new ResponseException
                {
                    Code = "SC-404",
                    Description = "No purchase found for this channel"
                }
            });
        }

        return Ok(response);
    }

    [HttpGet("purchase/{purchaseId}")]
    public async Task<IActionResult> GetPurchaseById(string purchaseId)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _stateChannelService.GetPurchaseByIdAsync(purchaseId);
        });

        if (response.Payload == null)
        {
            return NotFound(new Response<string>
            {
                Payload = null,
                Exception = new ResponseException
                {
                    Code = "SC-404",
                    Description = "Purchase not found"
                }
            });
        }

        return Ok(response);
    }
}

