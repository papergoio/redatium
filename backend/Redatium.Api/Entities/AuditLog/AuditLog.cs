namespace Redatium.Api.Entities.AuditLog;

public class AuditLog
{
    public Guid Id { get; set; }
    public string ActionType { get; set; } = string.Empty;
    public Guid UserId { get; set; }
    public Guid? DatasetId { get; set; }
    public Guid? TransactionId { get; set; }
    public string? Details { get; set; }
    public string? BlockchainTx { get; set; }
    public DateTime Created { get; set; }
    public DateTime? Changed { get; set; }
}
