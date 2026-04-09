using Redatium.Api.DTOs.DataSharingRequest;

namespace Redatium.Api.Interfaces;

public interface IDataSharingRequestService
{
    /// <summary>
    /// Retrieves all data sharing requests visible to the user (where user is Requestor or Owner)
    /// </summary>
    Task<ReturnListDataSharingRequestDto> ListAsync(ListDataSharingRequestDto request, Guid userId);

    /// <summary>
    /// Creates a new data sharing request
    /// </summary>
    Task<DataSharingRequestDto> CreateAsync(CreateDataSharingRequestDto request, Guid userId);

    /// <summary>
    /// Updates the status of an existing data sharing request (approve/deny)
    /// </summary>
    Task<DataSharingRequestDto> RespondAsync(RespondDataSharingRequestDto request, Guid userId);

    /// <summary>
    /// Creates multiple data sharing requests in bulk
    /// </summary>
    Task<BulkRequestResultDto> CreateBulkAsync(CreateBulkDataSharingRequestDto request, Guid userId);

    /// <summary>
    /// Starts seeding a dataset for P2P transfer by storing the magnet URI
    /// </summary>
    Task<DataSharingRequestDto> StartSeedingAsync(Guid requestId, StartSeedingDto request, Guid userId);

    /// <summary>
    /// Retrieves the magnet URI for a data sharing request
    /// </summary>
    Task<string> GetMagnetUriAsync(Guid requestId, Guid userId);

    /// <summary>
    /// Marks a transfer as completed when the requestor finishes downloading
    /// </summary>
    Task<DataSharingRequestDto> CompleteDownloadAsync(Guid requestId, Guid userId);

    /// <summary>
    /// Marks a transfer as cancelled after cooperative close or dispute
    /// </summary>
    Task<DataSharingRequestDto> CancelDownloadAsync(Guid requestId, Guid userId);

    /// <summary>
    /// Retrieves a single data sharing request by ID
    /// </summary>
    Task<DataSharingRequestDto?> GetByIdAsync(Guid requestId, Guid userId);

    /// <summary>
    /// Sets the price on a data sharing request (called by owner)
    /// </summary>
    Task<DataSharingRequestDto> SetPriceAsync(Guid requestId, SetPriceDto dto, Guid userId);
}
