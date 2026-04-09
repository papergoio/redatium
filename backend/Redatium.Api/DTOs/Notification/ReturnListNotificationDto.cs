using Redatium.Api.DTOs.DataSource;

namespace Redatium.Api.DTOs.Notification;

public class ReturnListNotificationDto
{
    public List<NotificationDto> Data { get; set; } = new();
    public MetadataDto Metadata { get; set; } = new();
}
