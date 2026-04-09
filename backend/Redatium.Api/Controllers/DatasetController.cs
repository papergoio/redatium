using Microsoft.AspNetCore.Mvc;
using Redatium.Api.Common;
using Redatium.Api.DTOs.Dataset;
using Redatium.Api.Interfaces;

namespace Redatium.Api.Controllers;

[ApiController]
[Route("dataset")]
public class DatasetController : ControllerBase
{
    private readonly IDatasetService _datasetService;
    private readonly ICurrentUserService _currentUserService;

    public DatasetController(IDatasetService datasetService, ICurrentUserService currentUserService)
    {
        _datasetService = datasetService;
        _currentUserService = currentUserService;
    }

    [HttpGet("list")]
    public async Task<IActionResult> List()
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _datasetService.ListAsync(_currentUserService.GetCurrentUserId());
        });

        return Ok(response);
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetById(Guid id)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _datasetService.GetByIdAsync(id, _currentUserService.GetCurrentUserId());
        });

        return Ok(response);
    }

    [HttpPost("create")]
    public async Task<IActionResult> Create([FromBody] Request<CreateDatasetDto> request)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _datasetService.CreateAsync(request.Payload!, _currentUserService.GetCurrentUserId());
        });

        return Ok(response);
    }

    [HttpPost("update")]
    public async Task<IActionResult> Update([FromBody] Request<UpdateDatasetDto> request)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _datasetService.UpdateAsync(request.Payload!, _currentUserService.GetCurrentUserId());
        });

        return Ok(response);
    }

    [HttpPost("delete")]
    public async Task<IActionResult> Delete([FromBody] Request<DeleteDatasetDto> request)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _datasetService.DeleteAsync(request.Payload!.DatasetId, _currentUserService.GetCurrentUserId());
        });

        return Ok(response);
    }

    [HttpPost("browse")]
    public async Task<IActionResult> Browse([FromBody] Request<BrowseDatasetRequestDto> request)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _datasetService.BrowseAsync(request.Payload!, _currentUserService.GetCurrentUserId());
        });

        return Ok(response);
    }

    [HttpGet("types")]
    public async Task<IActionResult> GetTypes()
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _datasetService.GetTypesAsync();
        });

        return Ok(response);
    }
}
