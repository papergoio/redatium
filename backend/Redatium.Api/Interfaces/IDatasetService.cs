using Redatium.Api.Common;
using Redatium.Api.DTOs.Dataset;

namespace Redatium.Api.Interfaces;

public interface IDatasetService
{
    /// <summary>
    /// Gets a single dataset by ID
    /// </summary>
    Task<DatasetDto> GetByIdAsync(Guid datasetId, Guid userId);

    /// <summary>
    /// Lists all datasets for the current user with marketplace statistics
    /// </summary>
    Task<PagedResult<BrowseDatasetDto>> ListAsync(Guid userId);

    /// <summary>
    /// Creates a new dataset for the user
    /// </summary>
    Task<DatasetDto> CreateAsync(CreateDatasetDto request, Guid userId);

    /// <summary>
    /// Updates an existing dataset for the user
    /// </summary>
    Task<DatasetDto> UpdateAsync(UpdateDatasetDto request, Guid userId);

    /// <summary>
    /// Deletes a dataset for the user
    /// </summary>
    Task<bool> DeleteAsync(Guid datasetId, Guid userId);

    /// <summary>
    /// Browse all datasets in the marketplace with filters and pagination
    /// </summary>
    Task<PagedResult<BrowseDatasetDto>> BrowseAsync(BrowseDatasetRequestDto request, Guid userId);

    /// <summary>
    /// Get all available dataset types
    /// </summary>
    Task<List<DatasetTypeDto>> GetTypesAsync();
}
