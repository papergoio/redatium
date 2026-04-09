using Microsoft.AspNetCore.Mvc;
using Redatium.Api.Common;
using Redatium.Api.DTOs.DataSharingRequest;
using Redatium.Api.Interfaces;

namespace Redatium.Api.Controllers;

[ApiController]
[Route("request")]
public class DataSharingRequestController : ControllerBase
{
    private readonly IDataSharingRequestService _dataSharingRequestService;
    private readonly ICurrentUserService _currentUserService;

    public DataSharingRequestController(IDataSharingRequestService dataSharingRequestService, ICurrentUserService currentUserService)
    {
        _dataSharingRequestService = dataSharingRequestService;
        _currentUserService = currentUserService;
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetById(Guid id)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _dataSharingRequestService.GetByIdAsync(id, _currentUserService.GetCurrentUserId());
        });

        if (response.Payload == null)
        {
            return NotFound(new Response<string>
            {
                Payload = null,
                Exception = new ResponseException
                {
                    Code = "DP-404",
                    Description = "Data sharing request not found"
                }
            });
        }

        return Ok(response);
    }

    [HttpPost("list")]
    public async Task<IActionResult> List([FromBody] Request<ListDataSharingRequestDto> request)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _dataSharingRequestService.ListAsync(request.Payload!, _currentUserService.GetCurrentUserId());
        });

        return Ok(response);
    }

    [HttpPost("create")]
    public async Task<IActionResult> Create([FromBody] Request<CreateDataSharingRequestDto> request)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _dataSharingRequestService.CreateAsync(request.Payload!, _currentUserService.GetCurrentUserId());
        });

        return Ok(response);
    }

    [HttpPost("respond")]
    public async Task<IActionResult> Respond([FromBody] Request<RespondDataSharingRequestDto> request)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _dataSharingRequestService.RespondAsync(request.Payload!, _currentUserService.GetCurrentUserId());
        });

        return Ok(response);
    }

    [HttpPost("create-bulk")]
    public async Task<IActionResult> CreateBulk([FromBody] Request<CreateBulkDataSharingRequestDto> request)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _dataSharingRequestService.CreateBulkAsync(request.Payload!, _currentUserService.GetCurrentUserId());
        });

        return Ok(response);
    }

    [HttpPost("{id}/start-seeding")]
    public async Task<IActionResult> StartSeeding(Guid id, [FromBody] Request<StartSeedingDto> request)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _dataSharingRequestService.StartSeedingAsync(id, request.Payload!, _currentUserService.GetCurrentUserId());
        });

        return Ok(response);
    }

    [HttpGet("{id}/magnet-uri")]
    public async Task<IActionResult> GetMagnetUri(Guid id)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _dataSharingRequestService.GetMagnetUriAsync(id, _currentUserService.GetCurrentUserId());
        });

        return Ok(response);
    }

    [HttpPost("{id}/complete-download")]
    public async Task<IActionResult> CompleteDownload(Guid id)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _dataSharingRequestService.CompleteDownloadAsync(id, _currentUserService.GetCurrentUserId());
        });

        return Ok(response);
    }

    [HttpPost("{id}/cancel-download")]
    public async Task<IActionResult> CancelDownload(Guid id)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _dataSharingRequestService.CancelDownloadAsync(id, _currentUserService.GetCurrentUserId());
        });

        return Ok(response);
    }

    [HttpPost("{id}/set-price")]
    public async Task<IActionResult> SetPrice(Guid id, [FromBody] Request<SetPriceDto> request)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _dataSharingRequestService.SetPriceAsync(id, request.Payload!, _currentUserService.GetCurrentUserId());
        });

        return Ok(response);
    }
}
