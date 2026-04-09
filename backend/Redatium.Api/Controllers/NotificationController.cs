using Microsoft.AspNetCore.Mvc;
using Redatium.Api.Common;
using Redatium.Api.DTOs.Notification;
using Redatium.Api.Interfaces;

namespace Redatium.Api.Controllers;

[ApiController]
[Route("notification")]
public class NotificationController : ControllerBase
{
    private readonly INotificationService _notificationService;
    private readonly ICurrentUserService _currentUserService;

    public NotificationController(INotificationService notificationService, ICurrentUserService currentUserService)
    {
        _notificationService = notificationService;
        _currentUserService = currentUserService;
    }

    [HttpPost("list")]
    public async Task<IActionResult> List([FromBody] Request<NotificationListRequestDto> request)
    {
        var listRequest = request.Payload ?? new NotificationListRequestDto
        {
            PageLimit = 10,
            PageOffset = 0
        };

        // Set defaults if not provided
        listRequest.PageLimit = listRequest.PageLimit > 0 ? listRequest.PageLimit : 10;
        listRequest.PageOffset = listRequest.PageOffset >= 0 ? listRequest.PageOffset : 0;

        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _notificationService.ListAsync(listRequest, _currentUserService.GetCurrentUserId());
        });

        return Ok(response);
    }

    [HttpPost("read")]
    public async Task<IActionResult> Read([FromBody] Request<NotificationReadRequestDto> request)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _notificationService.ReadAsync(
                _currentUserService.GetCurrentUserId(),
                request.Payload!.NotificationId);
        });

        return Ok(response);
    }
}
