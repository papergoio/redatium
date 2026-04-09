using Microsoft.AspNetCore.Mvc;
using Redatium.Api.Common;
using Redatium.Api.DTOs.DataTransaction;
using Redatium.Api.DTOs.Monetization;
using Redatium.Api.Interfaces;

namespace Redatium.Api.Controllers;

[ApiController]
[Route("transaction")]
public class DataTransactionController : ControllerBase
{
    private readonly IDataTransactionService _dataTransactionService;
    private readonly ICurrentUserService _currentUserService;

    public DataTransactionController(IDataTransactionService dataTransactionService, ICurrentUserService currentUserService)
    {
        _dataTransactionService = dataTransactionService;
        _currentUserService = currentUserService;
    }

    [HttpGet("list")]
    public async Task<IActionResult> List([FromQuery] int pageLimit, [FromQuery] int pageOffset,
        [FromQuery] string? sortField, [FromQuery] string? sortOrder, [FromQuery] string? searchTerm,
        [FromQuery] string? status, [FromQuery] Guid? datasetId)
    {
        var listRequest = new ListDataTransactionRequestDto
        {
            PageLimit = pageLimit > 0 ? pageLimit : 10,
            PageOffset = pageOffset >= 0 ? pageOffset : 0,
            SortField = sortField,
            SortOrder = sortOrder,
            SearchTerm = searchTerm,
            Status = status,
            DatasetId = datasetId
        };

        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _dataTransactionService.ListAsync(listRequest, _currentUserService.GetCurrentUserId());
        });

        return Ok(response);
    }

    [HttpPost("create")]
    public async Task<IActionResult> Create([FromBody] Request<CreateDataTransactionDto> request)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _dataTransactionService.CreateAsync(request.Payload!, _currentUserService.GetCurrentUserId());
        });

        return Ok(response);
    }

    [HttpPost("create-bulk")]
    public async Task<IActionResult> CreateBulk([FromBody] Request<CreateBulkDataTransactionDto> request)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _dataTransactionService.CreateBulkAsync(request.Payload!, _currentUserService.GetCurrentUserId());
        });

        return Ok(response);
    }

    [HttpGet("status")]
    public async Task<IActionResult> Status([FromQuery] Guid transactionId)
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _dataTransactionService.StatusAsync(transactionId, _currentUserService.GetCurrentUserId());
        });

        return Ok(response);
    }

    [HttpGet("token")]
    public async Task<IActionResult> TokenTransactions([FromQuery] int pageLimit, [FromQuery] int pageOffset,
        [FromQuery] string? sortField, [FromQuery] string? sortOrder, [FromQuery] string? searchTerm,
        [FromQuery] string? transactionType)
    {
        var listRequest = new ListTokenTransactionRequestDto
        {
            PageLimit = pageLimit > 0 ? pageLimit : 10,
            PageOffset = pageOffset >= 0 ? pageOffset : 0,
            SortField = sortField,
            SortOrder = sortOrder,
            SearchTerm = searchTerm,
            TransactionType = transactionType
        };

        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _dataTransactionService.TokenTransactionsAsync(listRequest, _currentUserService.GetCurrentUserId());
        });

        return Ok(response);
    }

    [HttpGet("recent-activity")]
    public async Task<IActionResult> RecentActivity()
    {
        var response = await SafeExecutor.ExecuteAsync(async () =>
        {
            return await _dataTransactionService.RecentActivityAsync(_currentUserService.GetCurrentUserId());
        });

        return Ok(response);
    }
}
