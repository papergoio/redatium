using Redatium.Api.DTOs.DataTransaction;
using Redatium.Api.DTOs.Monetization;

namespace Redatium.Api.Interfaces;

public interface IDataTransactionService
{
    /// <summary>
    /// Lists all data transactions for the current user (as buyer or seller) with pagination
    /// </summary>
    Task<ReturnListDataTransactionDto> ListAsync(ListDataTransactionRequestDto request, Guid userId);

    /// <summary>
    /// Creates a new data transaction
    /// </summary>
    Task<DataTransactionDto> CreateAsync(CreateDataTransactionDto request, Guid userId);

    /// <summary>
    /// Creates multiple data transactions in bulk
    /// </summary>
    Task<BulkTransactionResultDto> CreateBulkAsync(CreateBulkDataTransactionDto request, Guid userId);

    /// <summary>
    /// Gets the status of a specific transaction
    /// </summary>
    Task<DataTransactionDto> StatusAsync(Guid transactionId, Guid userId);

    /// <summary>
    /// Gets token transactions for the current user with pagination
    /// </summary>
    Task<ReturnListTokenTransactionDto> TokenTransactionsAsync(ListTokenTransactionRequestDto request, Guid userId);

    /// <summary>
    /// Gets recent activity (top 20 data transactions ordered by created date)
    /// </summary>
    Task<List<DataTransactionDto>> RecentActivityAsync(Guid userId);
}
