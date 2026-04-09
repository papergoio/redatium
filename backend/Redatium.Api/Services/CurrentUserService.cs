using Dapper;
using Npgsql;
using Redatium.Api.Interfaces;
using Redatium.Api.Common.Exceptions;
using Redatium.Api.Entities.User;

namespace Redatium.Api.Services;

/// <summary>
/// Service for retrieving the current authenticated user
/// </summary>
public class CurrentUserService : ICurrentUserService
{
    private readonly IHttpContextAccessor _httpContextAccessor;
    private readonly string _connectionString;

    public CurrentUserService(IHttpContextAccessor httpContextAccessor, IConfiguration configuration)
    {
        _httpContextAccessor = httpContextAccessor;
        _connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("Connection string 'DefaultConnection' not found.");
    }

    /// <summary>
    /// Gets the current user's ID by looking up the wallet address from the X-User-Id header
    /// </summary>
    /// <returns>The current user's ID</returns>
    /// <exception cref="BusinessException">Thrown when X-User-Id header is missing or no user found</exception>
    public Guid GetCurrentUserId()
    {
        var httpContext = _httpContextAccessor.HttpContext;

        if (httpContext == null)
        {
            throw new BusinessException("HTTP_CONTEXT_NOT_AVAILABLE", "HTTP context is not available");
        }

        var userIdHeader = httpContext.Request.Headers["X-User-Id"].FirstOrDefault();

        if (string.IsNullOrEmpty(userIdHeader))
        {
            throw new BusinessException("AUTH_REQUIRED", "X-User-Id header is required");
        }

        // If it's a wallet address, look up the user
        if (userIdHeader.StartsWith("0x", StringComparison.OrdinalIgnoreCase))
        {
            var walletAddress = userIdHeader.ToLower();
            var userWallet = GetUserWalletByAddressAsync(walletAddress).GetAwaiter().GetResult();

            if (userWallet != null)
            {
                return userWallet.UserId;
            }

            throw new BusinessException("USER_NOT_FOUND", $"No user found for wallet address: {walletAddress}");
        }

        // Try parsing as GUID
        if (Guid.TryParse(userIdHeader, out var parsedUserId))
        {
            return parsedUserId;
        }

        throw new BusinessException("INVALID_USER_ID", "X-User-Id must be a wallet address (0x...) or GUID");
    }

    private async Task<UserWallet?> GetUserWalletByAddressAsync(string walletAddress)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = "SELECT * FROM \"UserWallets\" WHERE \"WalletAddress\" = @WalletAddress";
        return await connection.QueryFirstOrDefaultAsync<UserWallet>(sql, new { WalletAddress = walletAddress });
    }
}
