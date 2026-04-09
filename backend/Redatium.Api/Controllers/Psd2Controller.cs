using Microsoft.AspNetCore.Mvc;
using Redatium.Api.Common;
using Redatium.Api.DTOs.Psd2;
using Redatium.Api.Interfaces;

namespace Redatium.Api.Controllers;

/// <summary>
/// PSD2 Banking Integration Controller
/// Handles NBG (National Bank of Greece) OAuth2 consent flow for account access
/// </summary>
[ApiController]
[Route("adapters/psd2")]
public class Psd2Controller : ControllerBase
{
    private readonly IPsd2Adapter _psd2Adapter;
    private readonly ILogger<Psd2Controller> _logger;

    public Psd2Controller(IPsd2Adapter psd2Adapter, ILogger<Psd2Controller> logger)
    {
        _psd2Adapter = psd2Adapter;
        _logger = logger;
    }

    /// <summary>
    /// Step 1: Initiates PSD2 consent flow
    /// Mobile app calls this to get consent ID and authorization URL
    /// </summary>
    /// <param name="expirationDate">Optional consent expiration date (default: 90 days)</param>
    /// <returns>Consent ID and NBG authorization URL for user authentication</returns>
    [HttpPost("consents/initiate")]
    public async Task<IActionResult> InitiateConsent([FromQuery] DateTime? expirationDate = null)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            _logger.LogInformation("Initiating PSD2 consent");
            return await _psd2Adapter.InitiateConsentAsync(expirationDate);
        });

        return Ok(response);
    }

    /// <summary>
    /// Step 2: Exchanges authorization code for access token
    /// Mobile app calls this after user completes authentication at NBG
    /// </summary>
    /// <param name="request">Request containing authorization code from NBG callback</param>
    /// <returns>Access token and expiration information</returns>
    [HttpPost("token")]
    public async Task<IActionResult> ExchangeToken([FromBody] Request<ExchangeTokenRequestDto> request)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            if (request.Payload == null || string.IsNullOrEmpty(request.Payload.Code))
            {
                throw new ArgumentException("Authorization code is required");
            }

            _logger.LogInformation("Exchanging authorization code for token");
            return await _psd2Adapter.ExchangeCodeForTokenAsync(request.Payload.Code);
        });

        return Ok(response);
    }
}
