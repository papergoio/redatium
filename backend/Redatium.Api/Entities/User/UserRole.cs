namespace Redatium.Api.Entities.User;

public class UserRole
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public Guid RoleId { get; set; }
    public DateTime Created { get; set; }
    public DateTime? Changed { get; set; }
}
