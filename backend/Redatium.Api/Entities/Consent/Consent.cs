namespace Redatium.Api.Entities.Consent;

public class Consent
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public Guid DatasetId { get; set; }
    public string Action { get; set; } = string.Empty;
    public Guid? TransactionId { get; set; }
    public DateTime Created { get; set; }
    public DateTime? Changed { get; set; }
}
