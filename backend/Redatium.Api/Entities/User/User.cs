namespace Redatium.Api.Entities.User;

public class User
{
    public Guid Id { get; set; }
    public string Username { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public bool Status { get; set; }
    public DateTime Created { get; set; }
    public DateTime? Changed { get; set; }
}
