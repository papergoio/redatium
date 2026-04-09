namespace Redatium.Api.DTOs.User;

public class UserWalletDto
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string WalletAddress { get; set; } = string.Empty;
    public decimal Balance { get; set; }
    public DateTime Created { get; set; }
    public DateTime? Changed { get; set; }
}
