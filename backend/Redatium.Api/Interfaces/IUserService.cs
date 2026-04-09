using Redatium.Api.DTOs.User;

namespace Redatium.Api.Interfaces;

public interface IUserService
{
    Task<UserWalletDto> GetWalletAsync(Guid userId);
    Task<bool> IsWalletRegisteredAsync(string walletAddress);
}
