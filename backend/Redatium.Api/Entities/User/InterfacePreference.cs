namespace Redatium.Api.Entities.User;

public class InterfacePreference
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string Preferences { get; set; } = string.Empty;
    public DateTime Created { get; set; }
    public DateTime? Changed { get; set; }
}
