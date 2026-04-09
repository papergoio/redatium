using Dapper;
using Npgsql;
using Redatium.Api.Common.Exceptions;
using Redatium.Api.DTOs.User;
using Redatium.Api.Entities.User;
using Redatium.Api.Interfaces;

namespace Redatium.Api.Services;

public class UserService : IUserService
{
    private readonly string _connectionString;

    public UserService(IConfiguration configuration)
    {
        _connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("Connection string 'DefaultConnection' not found.");
    }

    public async Task<UserWalletDto> GetWalletAsync(Guid userId)
    {
        // Fetch wallet
        var wallet = await GetUserWalletByUserIdAsync(userId);
        if (wallet == null)
        {
            throw new TechnicalException("SD-404", "Wallet not found");
        }

        // Map to UserWalletDto
        return new UserWalletDto
        {
            Id = wallet.Id,
            UserId = wallet.UserId,
            WalletAddress = wallet.WalletAddress,
            Balance = wallet.Balance,
            Created = wallet.Created,
            Changed = wallet.Changed
        };
    }

    public async Task<bool> IsWalletRegisteredAsync(string walletAddress)
    {
        if (string.IsNullOrEmpty(walletAddress))
            return false;

        using var connection = new NpgsqlConnection(_connectionString);
        var sql = "SELECT COUNT(*) FROM \"UserWallets\" WHERE LOWER(\"WalletAddress\") = LOWER(@WalletAddress)";
        var count = await connection.ExecuteScalarAsync<int>(sql, new { WalletAddress = walletAddress });
        return count > 0;
    }

    private async Task<UserWallet?> GetUserWalletByUserIdAsync(Guid userId)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = "SELECT * FROM \"UserWallets\" WHERE \"UserId\" = @UserId";
        return await connection.QueryFirstOrDefaultAsync<UserWallet>(sql, new { UserId = userId });
    }
}
