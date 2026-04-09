using Redatium.Api.DTOs.Notification;

namespace Redatium.Api.Interfaces;

public interface INotificationService
{
    /// <summary>
    /// Lists all notifications for the specified user with pagination
    /// </summary>
    Task<ReturnListNotificationDto> ListAsync(NotificationListRequestDto request, Guid userId);

    /// <summary>
    /// Marks a notification as read for the specified user
    /// </summary>
    Task<NotificationDto> ReadAsync(Guid userId, Guid notificationId);
}
