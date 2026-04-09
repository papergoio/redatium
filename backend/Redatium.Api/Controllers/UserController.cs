using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Redatium.Api.Common;
using Redatium.Api.Interfaces;

namespace Redatium.Api.Controllers;

[ApiController]
[Route("user")]
public class UserController : ControllerBase
{
    private readonly IUserService _userService;
    private readonly ICurrentUserService _currentUserService;

    public UserController(IUserService userService, ICurrentUserService currentUserService)
    {
        _userService = userService;
        _currentUserService = currentUserService;
    }

    [HttpGet("wallet")]
    public async Task<IActionResult> GetWallet()
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _userService.GetWalletAsync(_currentUserService.GetCurrentUserId());
        });

        return Ok(response);
    }

    /// <summary>
    /// Check if a wallet address is registered (no auth required).
    /// Returns 200 with isRegistered: true/false.
    /// </summary>
    [HttpGet("wallet/check/{walletAddress}")]
    [AllowAnonymous]
    public async Task<IActionResult> CheckWalletRegistered(string walletAddress)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            var isRegistered = await _userService.IsWalletRegisteredAsync(walletAddress);
            return new { IsRegistered = isRegistered, WalletAddress = walletAddress.ToLowerInvariant() };
        });

        return Ok(response);
    }
}
