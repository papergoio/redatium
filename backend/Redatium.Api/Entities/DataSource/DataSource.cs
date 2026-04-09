namespace Redatium.Api.Entities.DataSource;

public class DataSource
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateTime? LastSync { get; set; }
    public DateTime Created { get; set; }
    public DateTime? Changed { get; set; }
}
