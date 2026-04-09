namespace Redatium.Api.Entities.User;

public class Profile
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string? DisplayName { get; set; }
    public string? Bio { get; set; }
    public DateTime Created { get; set; }
    public DateTime? Changed { get; set; }
}
