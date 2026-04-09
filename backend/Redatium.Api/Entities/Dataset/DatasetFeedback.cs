namespace Redatium.Api.Entities.Dataset;

public class DatasetFeedback
{
    public Guid Id { get; set; }
    public Guid DatasetId { get; set; }
    public Guid UserId { get; set; }
    public int Rating { get; set; }
    public string Feedback { get; set; } = string.Empty;
    public DateTime Created { get; set; }
    public DateTime? Changed { get; set; }
}
