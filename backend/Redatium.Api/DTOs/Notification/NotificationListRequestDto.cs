namespace Redatium.Api.DTOs.Notification;

public class NotificationListRequestDto
{
    public int PageLimit { get; set; }
    public int PageOffset { get; set; }
    public string? SortField { get; set; }
    public string? SortOrder { get; set; }
    public string? SearchTerm { get; set; }
    public bool? IsRead { get; set; }
}
