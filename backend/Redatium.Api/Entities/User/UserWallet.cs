namespace Redatium.Api.Entities.User;

public class UserWallet
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string WalletAddress { get; set; } = string.Empty;
    public decimal Balance { get; set; }
    public DateTime Created { get; set; }
    public DateTime? Changed { get; set; }
}
