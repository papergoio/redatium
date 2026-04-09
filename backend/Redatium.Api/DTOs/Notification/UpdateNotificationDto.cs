namespace Redatium.Api.DTOs.Notification;

public class UpdateNotificationDto
{
    public Guid Id { get; set; }
    public string? Status { get; set; }
    public DateTime? Changed { get; set; }
}
