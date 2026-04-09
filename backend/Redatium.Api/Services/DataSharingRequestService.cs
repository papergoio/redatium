using Dapper;
using Npgsql;
using Redatium.Api.Common;
using Redatium.Api.Common.Exceptions;
using Redatium.Api.DTOs.DataSharingRequest;
using Redatium.Api.DTOs.DataSource;
using Redatium.Api.DTOs.Notification;
using Redatium.Api.Entities.DataSharingRequest;
using Redatium.Api.Interfaces;

namespace Redatium.Api.Services;

public class DataSharingRequestService : IDataSharingRequestService
{
    private readonly string _connectionString;
    private readonly IAuthorizationService _authorizationService;
    private readonly INotificationService _notificationService;

    public DataSharingRequestService(
        IConfiguration configuration,
        IAuthorizationService authorizationService,
        INotificationService notificationService)
    {
        _connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("Connection string 'DefaultConnection' not found.");
        _authorizationService = authorizationService;
        _notificationService = notificationService;
    }

    public async Task<ReturnListDataSharingRequestDto> ListAsync(ListDataSharingRequestDto request, Guid userId)
    {
        // 1. Validate userId
        if (userId == Guid.Empty)
        {
            throw new BusinessException("DP-422", "UserId is required");
        }

        // Validate pagination parameters
        if (request.PageLimit <= 0)
        {
            throw new BusinessException("DP-422", "PageLimit must be greater than 0");
        }

        if (request.PageOffset < 0)
        {
            throw new BusinessException("DP-422", "PageOffset must be greater than or equal to 0");
        }

        // 2. Authorization Check
        var isAuthorized = await _authorizationService.AuthorizeAsync(userId, "List");
        if (!isAuthorized)
        {
            throw new TechnicalException("DP-401", "User is not authorized to perform this operation");
        }

        // 3. Fetch DataSharingRequests with joined data
        PagedResult<DataSharingRequestExtended> pagedResult;
        try
        {
            pagedResult = await GetPagedAsync(request, userId);
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error retrieving data sharing requests: {ex.Message}");
        }

        // 4. Map to DataSharingRequestDto with joined fields
        var requestDtos = pagedResult.Records.Select(r => new DataSharingRequestDto
        {
            Id = r.Id,
            RequestorId = r.RequestorId,
            OwnerId = r.OwnerId,
            DatasetId = r.DatasetId,
            Status = r.Status,
            Purpose = r.Purpose,
            Created = r.Created,
            Changed = r.Changed,
            MagnetUri = r.MagnetUri,
            TransferStatus = r.TransferStatus,
            SeedingStartedAt = r.SeedingStartedAt,
            DownloadCompletedAt = r.DownloadCompletedAt,
            HashLock = r.HashLock,
            EscrowTxHash = r.EscrowTxHash,
            EscrowState = r.EscrowState,
            EscrowExpiry = r.EscrowExpiry,
            BuyerConfirmedAt = r.BuyerConfirmedAt,
            ClaimTxHash = r.ClaimTxHash,
            DatasetName = r.DatasetName,
            DatasetType = r.DatasetType,
            Price = r.Price,
            OwnerUsername = r.OwnerUsername,
            RequestorUsername = r.RequestorUsername
        }).ToList();

        // 5. Map to ReturnListDataSharingRequestDto
        var result = new ReturnListDataSharingRequestDto
        {
            Data = requestDtos,
            Metadata = new MetadataDto
            {
                PageLimit = request.PageLimit,
                PageOffset = request.PageOffset,
                Total = pagedResult.TotalRecords
            }
        };

        // 6. Return
        return result;
    }

    public async Task<DataSharingRequestDto> CreateAsync(CreateDataSharingRequestDto request, Guid userId)
    {
        // Auto-populate RequestorId from current user if not provided
        var requestorId = request.RequestorId ?? userId;

        // 1. Validate request
        if (requestorId == Guid.Empty ||
            request.OwnerId == Guid.Empty ||
            request.DatasetId == Guid.Empty)
        {
            throw new BusinessException("DP-422", "RequestorId, OwnerId, and DatasetId are required");
        }

        // 2. Authorization Check - validate userId matches RequestorId
        if (userId != requestorId)
        {
            throw new TechnicalException("DP-401", "User can only create requests on their own behalf");
        }

        var isAuthorized = await _authorizationService.AuthorizeAsync(userId, "Create");
        if (!isAuthorized)
        {
            throw new TechnicalException("DP-401", "User is not authorized to perform this operation");
        }

        // 3. Validate Dataset exists
        try
        {
            var datasetExists = await ValidateDatasetExistsAsync(request.DatasetId, request.OwnerId);
            if (!datasetExists)
            {
                throw new TechnicalException("DP-404", "Dataset not found or does not belong to the specified owner");
            }
        }
        catch (TechnicalException)
        {
            throw;
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error validating dataset: {ex.Message}");
        }

        // 4. Map CreateDataSharingRequestDto to DataSharingRequest
        var dataSharingRequest = new DataSharingRequest
        {
            Id = Guid.NewGuid(),
            RequestorId = requestorId,
            OwnerId = request.OwnerId,
            DatasetId = request.DatasetId,
            Status = "pending",
            Purpose = request.Purpose,
            Created = DateTime.UtcNow,
            Changed = null
        };

        // 5. Insert into database
        try
        {
            await InsertAsync(dataSharingRequest);
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error creating data sharing request: {ex.Message}");
        }

        // 6. Send notification to Owner
        try
        {
            var notification = new CreateNotificationDto
            {
                UserId = request.OwnerId,
                Type = "DataRequest",
                Message = $"New data sharing request received for your dataset. Purpose: {request.Purpose ?? "Not specified"}",
                Status = "unread"
            };

            // Use reflection to call internal CreateAsync method
            var createMethod = typeof(NotificationService).GetMethod(
                "CreateAsync",
                System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance);

            if (createMethod != null && _notificationService is NotificationService notificationService)
            {
                await (Task<NotificationDto>)createMethod.Invoke(notificationService, new object[] { notification })!;
            }
        }
        catch (Exception)
        {
            // Notification failure should not prevent request creation
            // Log error in production
        }

        // 7. Map to DataSharingRequestDto
        var result = new DataSharingRequestDto
        {
            Id = dataSharingRequest.Id,
            RequestorId = requestorId,
            OwnerId = dataSharingRequest.OwnerId,
            DatasetId = dataSharingRequest.DatasetId,
            Status = dataSharingRequest.Status,
            Purpose = dataSharingRequest.Purpose,
            Created = dataSharingRequest.Created,
            Changed = dataSharingRequest.Changed
        };

        // 8. Return
        return result;
    }

    public async Task<DataSharingRequestDto> RespondAsync(RespondDataSharingRequestDto request, Guid userId)
    {
        // 1. Validate request
        if (request.Id == Guid.Empty || string.IsNullOrWhiteSpace(request.Status))
        {
            throw new BusinessException("DP-422", "Id and Status are required");
        }

        // 2. Fetch DataSharingRequest
        DataSharingRequest? dataSharingRequest;
        try
        {
            dataSharingRequest = await GetByIdAsync(request.Id);
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error retrieving data sharing request: {ex.Message}");
        }

        if (dataSharingRequest == null)
        {
            throw new TechnicalException("DP-404", "Data sharing request not found");
        }

        // 3. Authorization Check - validate userId matches OwnerId
        if (userId != dataSharingRequest.OwnerId)
        {
            throw new TechnicalException("DP-401", "Only the data owner can respond to this request");
        }

        var isAuthorized = await _authorizationService.AuthorizeAsync(userId, "Respond");
        if (!isAuthorized)
        {
            throw new TechnicalException("DP-401", "User is not authorized to perform this operation");
        }

        // 4. Update Entity
        dataSharingRequest.Status = request.Status;
        dataSharingRequest.Changed = DateTime.UtcNow;

        // 5. Update in database
        try
        {
            await UpdateAsync(dataSharingRequest);
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error updating data sharing request: {ex.Message}");
        }

        // 6. Send notification to Requestor
        try
        {
            var statusText = request.Status.ToLower() == "approved" ? "approved" : "denied";
            var notification = new CreateNotificationDto
            {
                UserId = dataSharingRequest.RequestorId,
                Type = "DataRequest",
                Message = $"Your data sharing request has been {statusText}.",
                Status = "unread"
            };

            // Use reflection to call internal CreateAsync method
            var createMethod = typeof(NotificationService).GetMethod(
                "CreateAsync",
                System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance);

            if (createMethod != null && _notificationService is NotificationService notificationService)
            {
                await (Task<NotificationDto>)createMethod.Invoke(notificationService, new object[] { notification })!;
            }
        }
        catch (Exception)
        {
            // Notification failure should not prevent response
            // Log error in production
        }

        // 7. Map to DataSharingRequestDto
        var result = new DataSharingRequestDto
        {
            Id = dataSharingRequest.Id,
            RequestorId = dataSharingRequest.RequestorId,
            OwnerId = dataSharingRequest.OwnerId,
            DatasetId = dataSharingRequest.DatasetId,
            Status = dataSharingRequest.Status,
            Purpose = dataSharingRequest.Purpose,
            Created = dataSharingRequest.Created,
            Changed = dataSharingRequest.Changed
        };

        // 8. Return
        return result;
    }

    public async Task<BulkRequestResultDto> CreateBulkAsync(CreateBulkDataSharingRequestDto request, Guid userId)
    {
        // 1. Validate request
        if (request.Requests == null || request.Requests.Count == 0)
        {
            throw new BusinessException("DP-422", "Requests list cannot be empty");
        }

        var result = new BulkRequestResultDto
        {
            Successful = new List<DataSharingRequestDto>(),
            Failed = new List<FailedRequestDto>()
        };

        // 2. Process each request with individual error handling
        foreach (var singleRequest in request.Requests)
        {
            try
            {
                // Auto-populate RequestorId from current user if not provided
                var requestorId = singleRequest.RequestorId ?? userId;

                // Validate individual request
                if (requestorId == Guid.Empty ||
                    singleRequest.OwnerId == Guid.Empty ||
                    singleRequest.DatasetId == Guid.Empty)
                {
                    throw new BusinessException("DP-422", "RequestorId, OwnerId, and DatasetId are required");
                }

                // Authorization Check - validate userId matches RequestorId
                if (userId != requestorId)
                {
                    throw new TechnicalException("DP-401", "User can only create requests on their own behalf");
                }

                var isAuthorized = await _authorizationService.AuthorizeAsync(userId, "Create");
                if (!isAuthorized)
                {
                    throw new TechnicalException("DP-401", "User is not authorized to perform this operation");
                }

                // Validate Dataset exists
                var datasetExists = await ValidateDatasetExistsAsync(singleRequest.DatasetId, singleRequest.OwnerId);
                if (!datasetExists)
                {
                    throw new TechnicalException("DP-404", "Dataset not found or does not belong to the specified owner");
                }

                // Create DataSharingRequest entity
                var dataSharingRequest = new DataSharingRequest
                {
                    Id = Guid.NewGuid(),
                    RequestorId = requestorId,
                    OwnerId = singleRequest.OwnerId,
                    DatasetId = singleRequest.DatasetId,
                    Status = "pending",
                    Purpose = singleRequest.Purpose,
                    Created = DateTime.UtcNow,
                    Changed = null
                };

                // Insert into database
                await InsertAsync(dataSharingRequest);

                // Send notification to Owner
                try
                {
                    var notification = new CreateNotificationDto
                    {
                        UserId = singleRequest.OwnerId,
                        Type = "DataRequest",
                        Message = $"New data sharing request received for your dataset. Purpose: {singleRequest.Purpose ?? "Not specified"}",
                        Status = "unread"
                    };

                    // Use reflection to call internal CreateAsync method
                    var createMethod = typeof(NotificationService).GetMethod(
                        "CreateAsync",
                        System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance);

                    if (createMethod != null && _notificationService is NotificationService notificationService)
                    {
                        await (Task<NotificationDto>)createMethod.Invoke(notificationService, new object[] { notification })!;
                    }
                }
                catch (Exception)
                {
                    // Notification failure should not prevent request creation
                }

                // Map to DTO and add to successful list
                var requestDto = new DataSharingRequestDto
                {
                    Id = dataSharingRequest.Id,
                    RequestorId = requestorId,
                    OwnerId = dataSharingRequest.OwnerId,
                    DatasetId = dataSharingRequest.DatasetId,
                    Status = dataSharingRequest.Status,
                    Purpose = dataSharingRequest.Purpose,
                    Created = dataSharingRequest.Created,
                    Changed = dataSharingRequest.Changed
                };

                result.Successful.Add(requestDto);
            }
            catch (BusinessException ex)
            {
                result.Failed.Add(new FailedRequestDto
                {
                    Request = singleRequest,
                    ErrorCode = ex.Code,
                    ErrorMessage = ex.Message
                });
            }
            catch (TechnicalException ex)
            {
                result.Failed.Add(new FailedRequestDto
                {
                    Request = singleRequest,
                    ErrorCode = ex.Code,
                    ErrorMessage = ex.Message
                });
            }
            catch (Exception ex)
            {
                result.Failed.Add(new FailedRequestDto
                {
                    Request = singleRequest,
                    ErrorCode = "DP-500",
                    ErrorMessage = $"Unexpected error: {ex.Message}"
                });
            }
        }

        // 3. Return result with successful and failed requests
        return result;
    }

    // Private database repository methods

    private async Task<PagedResult<DataSharingRequestExtended>> GetPagedAsync(ListDataSharingRequestDto request, Guid userId)
    {
        using var connection = new NpgsqlConnection(_connectionString);

        var whereConditions = new List<string>
        {
            // User must be either Requestor or Owner
            "(dsr.\"RequestorId\" = @UserId OR dsr.\"OwnerId\" = @UserId)"
        };
        var parameters = new DynamicParameters();
        parameters.Add("UserId", userId);

        // Apply additional filters
        if (!string.IsNullOrWhiteSpace(request.Status))
        {
            whereConditions.Add("dsr.\"Status\" = @Status");
            parameters.Add("Status", request.Status);
        }

        if (request.RequestorId.HasValue)
        {
            whereConditions.Add("dsr.\"RequestorId\" = @RequestorId");
            parameters.Add("RequestorId", request.RequestorId.Value);
        }

        if (request.OwnerId.HasValue)
        {
            whereConditions.Add("dsr.\"OwnerId\" = @OwnerId");
            parameters.Add("OwnerId", request.OwnerId.Value);
        }

        var whereClause = "WHERE " + string.Join(" AND ", whereConditions);

        // Get total count
        var countSql = $"SELECT COUNT(*) FROM \"DataSharingRequests\" dsr {whereClause}";
        var totalRecords = await connection.ExecuteScalarAsync<int>(countSql, parameters);

        // Get paged records with joined data
        var sortField = !string.IsNullOrWhiteSpace(request.SortField) ? request.SortField : "Created";
        var sortOrder = !string.IsNullOrWhiteSpace(request.SortOrder) && request.SortOrder.ToUpper() == "ASC"
            ? "ASC"
            : "DESC";

        var sql = $@"
            SELECT
                dsr.""Id"",
                dsr.""RequestorId"",
                dsr.""OwnerId"",
                dsr.""DatasetId"",
                dsr.""Status"",
                dsr.""Purpose"",
                dsr.""Created"",
                dsr.""Changed"",
                dsr.""MagnetUri"",
                dsr.""TransferStatus"",
                dsr.""SeedingStartedAt"",
                dsr.""DownloadCompletedAt"",
                dsr.""HashLock"",
                dsr.""EscrowTxHash"",
                dsr.""EscrowSecret"",
                dsr.""EscrowState"",
                dsr.""EscrowExpiry"",
                dsr.""BuyerConfirmedAt"",
                dsr.""ClaimTxHash"",
                ds.""Name"" as DatasetName,
                dt.""Name"" as DatasetType,
                COALESCE(dsr.""Price"", ms.""Price"") as Price,
                owner.""Username"" as OwnerUsername,
                requestor.""Username"" as RequestorUsername
            FROM ""DataSharingRequests"" dsr
            LEFT JOIN ""Datasets"" ds ON dsr.""DatasetId"" = ds.""Id""
            LEFT JOIN ""DatasetTypes"" dt ON ds.""DatasetTypeId"" = dt.""Id""
            LEFT JOIN ""MonetizationSettings"" ms ON dsr.""DatasetId"" = ms.""DatasetId""
            LEFT JOIN ""Users"" owner ON dsr.""OwnerId"" = owner.""Id""
            LEFT JOIN ""Users"" requestor ON dsr.""RequestorId"" = requestor.""Id""
            {whereClause}
            ORDER BY dsr.""{sortField}"" {sortOrder}
            LIMIT @PageLimit OFFSET @PageOffset";

        parameters.Add("PageLimit", request.PageLimit);
        parameters.Add("PageOffset", request.PageOffset);

        var records = await connection.QueryAsync<DataSharingRequestExtended>(sql, parameters);

        return new PagedResult<DataSharingRequestExtended>
        {
            Records = records.ToList(),
            TotalRecords = totalRecords
        };
    }

    // Internal class to capture joined query results
    private class DataSharingRequestExtended : DataSharingRequest
    {
        public string? DatasetName { get; set; }
        public string? DatasetType { get; set; }
        public string? OwnerUsername { get; set; }
        public string? RequestorUsername { get; set; }
    }

    private async Task<DataSharingRequest?> GetByIdAsync(Guid id)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = "SELECT * FROM \"DataSharingRequests\" WHERE \"Id\" = @Id";
        return await connection.QueryFirstOrDefaultAsync<DataSharingRequest>(sql, new { Id = id });
    }

    private async Task InsertAsync(DataSharingRequest request)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = @"
            INSERT INTO ""DataSharingRequests""
            (""Id"", ""RequestorId"", ""OwnerId"", ""DatasetId"", ""Status"", ""Purpose"", ""Created"", ""Changed"")
            VALUES
            (@Id, @RequestorId, @OwnerId, @DatasetId, @Status, @Purpose, @Created, @Changed)";
        await connection.ExecuteAsync(sql, request);
    }

    private async Task UpdateAsync(DataSharingRequest request)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = @"
            UPDATE ""DataSharingRequests""
            SET ""Status"" = @Status,
                ""Changed"" = @Changed
            WHERE ""Id"" = @Id";
        await connection.ExecuteAsync(sql, request);
    }

    private async Task<bool> ValidateDatasetExistsAsync(Guid datasetId, Guid ownerId)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = "SELECT COUNT(*) FROM \"Datasets\" WHERE \"Id\" = @DatasetId AND \"OwnerId\" = @OwnerId";
        var count = await connection.ExecuteScalarAsync<int>(sql, new { DatasetId = datasetId, OwnerId = ownerId });
        return count > 0;
    }

    public async Task<DataSharingRequestDto> StartSeedingAsync(Guid requestId, StartSeedingDto request, Guid userId)
    {
        // 1. Validate request
        if (requestId == Guid.Empty || string.IsNullOrWhiteSpace(request.MagnetUri))
        {
            throw new BusinessException("DP-422", "RequestId and MagnetUri are required");
        }

        // 2. Fetch DataSharingRequest
        DataSharingRequest? dataSharingRequest;
        try
        {
            dataSharingRequest = await GetByIdAsync(requestId);
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error retrieving data sharing request: {ex.Message}");
        }

        if (dataSharingRequest == null)
        {
            throw new TechnicalException("DP-404", "Data sharing request not found");
        }

        // 3. Authorization Check - validate userId matches OwnerId (owner starts seeding)
        if (userId != dataSharingRequest.OwnerId)
        {
            throw new TechnicalException("DP-401", "Only the data owner can start seeding");
        }

        var isAuthorized = await _authorizationService.AuthorizeAsync(userId, "Respond");
        if (!isAuthorized)
        {
            throw new TechnicalException("DP-401", "User is not authorized to perform this operation");
        }

        // 4. Validate request is approved
        if (dataSharingRequest.Status != "approved")
        {
            throw new BusinessException("DP-422", "Can only start seeding for approved requests");
        }

        // 5. Update Entity
        dataSharingRequest.MagnetUri = request.MagnetUri;
        dataSharingRequest.TransferStatus = "seeding";
        dataSharingRequest.SeedingStartedAt = DateTime.UtcNow;
        dataSharingRequest.Changed = DateTime.UtcNow;

        // 6. Update in database
        try
        {
            await UpdateTransferStatusAsync(dataSharingRequest);
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error updating transfer status: {ex.Message}");
        }

        // 7. Map to DataSharingRequestDto
        var result = new DataSharingRequestDto
        {
            Id = dataSharingRequest.Id,
            RequestorId = dataSharingRequest.RequestorId,
            OwnerId = dataSharingRequest.OwnerId,
            DatasetId = dataSharingRequest.DatasetId,
            Status = dataSharingRequest.Status,
            Purpose = dataSharingRequest.Purpose,
            Created = dataSharingRequest.Created,
            Changed = dataSharingRequest.Changed,
            MagnetUri = dataSharingRequest.MagnetUri,
            TransferStatus = dataSharingRequest.TransferStatus,
            SeedingStartedAt = dataSharingRequest.SeedingStartedAt,
            DownloadCompletedAt = dataSharingRequest.DownloadCompletedAt
        };

        // 8. Return
        return result;
    }

    public async Task<string> GetMagnetUriAsync(Guid requestId, Guid userId)
    {
        // 1. Validate request
        if (requestId == Guid.Empty)
        {
            throw new BusinessException("DP-422", "RequestId is required");
        }

        // 2. Fetch DataSharingRequest
        DataSharingRequest? dataSharingRequest;
        try
        {
            dataSharingRequest = await GetByIdAsync(requestId);
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error retrieving data sharing request: {ex.Message}");
        }

        if (dataSharingRequest == null)
        {
            throw new TechnicalException("DP-404", "Data sharing request not found");
        }

        // 3. Authorization Check - validate userId matches RequestorId (requestor gets magnet URI)
        if (userId != dataSharingRequest.RequestorId)
        {
            throw new TechnicalException("DP-401", "Only the requestor can retrieve the magnet URI");
        }

        var isAuthorized = await _authorizationService.AuthorizeAsync(userId, "List");
        if (!isAuthorized)
        {
            throw new TechnicalException("DP-401", "User is not authorized to perform this operation");
        }

        // 4. Validate magnet URI exists
        if (string.IsNullOrWhiteSpace(dataSharingRequest.MagnetUri))
        {
            throw new TechnicalException("DP-404", "Magnet URI not available yet. Owner has not started seeding.");
        }

        // 5. Update TransferStatus to downloading if not already
        if (dataSharingRequest.TransferStatus == "seeding")
        {
            dataSharingRequest.TransferStatus = "downloading";
            dataSharingRequest.Changed = DateTime.UtcNow;
            try
            {
                await UpdateTransferStatusAsync(dataSharingRequest);
            }
            catch (Exception)
            {
                // Don't fail if status update fails
            }
        }

        // 6. Return magnet URI
        return dataSharingRequest.MagnetUri;
    }

    public async Task<DataSharingRequestDto> CompleteDownloadAsync(Guid requestId, Guid userId)
    {
        // 1. Validate request
        if (requestId == Guid.Empty)
        {
            throw new BusinessException("DP-422", "RequestId is required");
        }

        // 2. Fetch DataSharingRequest
        DataSharingRequest? dataSharingRequest;
        try
        {
            dataSharingRequest = await GetByIdAsync(requestId);
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error retrieving data sharing request: {ex.Message}");
        }

        if (dataSharingRequest == null)
        {
            throw new TechnicalException("DP-404", "Data sharing request not found");
        }

        // 3. Authorization Check - validate userId matches RequestorId
        if (userId != dataSharingRequest.RequestorId)
        {
            throw new TechnicalException("DP-401", "Only the requestor can mark download as complete");
        }

        var isAuthorized = await _authorizationService.AuthorizeAsync(userId, "List");
        if (!isAuthorized)
        {
            throw new TechnicalException("DP-401", "User is not authorized to perform this operation");
        }

        // 4. Update Entity
        dataSharingRequest.TransferStatus = "completed";
        dataSharingRequest.Status = "completed";
        dataSharingRequest.DownloadCompletedAt = DateTime.UtcNow;
        dataSharingRequest.Changed = DateTime.UtcNow;

        // 5. Update in database
        try
        {
            await UpdateTransferStatusAsync(dataSharingRequest);
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error completing download: {ex.Message}");
        }

        // 6. Map to DataSharingRequestDto
        var result = new DataSharingRequestDto
        {
            Id = dataSharingRequest.Id,
            RequestorId = dataSharingRequest.RequestorId,
            OwnerId = dataSharingRequest.OwnerId,
            DatasetId = dataSharingRequest.DatasetId,
            Status = dataSharingRequest.Status,
            Purpose = dataSharingRequest.Purpose,
            Created = dataSharingRequest.Created,
            Changed = dataSharingRequest.Changed,
            MagnetUri = dataSharingRequest.MagnetUri,
            TransferStatus = dataSharingRequest.TransferStatus,
            SeedingStartedAt = dataSharingRequest.SeedingStartedAt,
            DownloadCompletedAt = dataSharingRequest.DownloadCompletedAt
        };

        // 7. Return
        return result;
    }

    public async Task<DataSharingRequestDto> CancelDownloadAsync(Guid requestId, Guid userId)
    {
        if (requestId == Guid.Empty)
        {
            throw new BusinessException("DP-422", "RequestId is required");
        }

        DataSharingRequest? dataSharingRequest;
        try
        {
            dataSharingRequest = await GetByIdAsync(requestId);
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error retrieving data sharing request: {ex.Message}");
        }

        if (dataSharingRequest == null)
        {
            throw new TechnicalException("DP-404", "Data sharing request not found");
        }

        if (userId != dataSharingRequest.RequestorId)
        {
            throw new TechnicalException("DP-401", "Only the requestor can cancel a download");
        }

        dataSharingRequest.TransferStatus = "cancelled";
        dataSharingRequest.Status = "cancelled";
        dataSharingRequest.Changed = DateTime.UtcNow;

        try
        {
            await UpdateTransferStatusAsync(dataSharingRequest);
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error cancelling download: {ex.Message}");
        }

        return new DataSharingRequestDto
        {
            Id = dataSharingRequest.Id,
            RequestorId = dataSharingRequest.RequestorId,
            OwnerId = dataSharingRequest.OwnerId,
            DatasetId = dataSharingRequest.DatasetId,
            Status = dataSharingRequest.Status,
            Purpose = dataSharingRequest.Purpose,
            Created = dataSharingRequest.Created,
            Changed = dataSharingRequest.Changed,
            MagnetUri = dataSharingRequest.MagnetUri,
            TransferStatus = dataSharingRequest.TransferStatus,
            SeedingStartedAt = dataSharingRequest.SeedingStartedAt,
            DownloadCompletedAt = dataSharingRequest.DownloadCompletedAt
        };
    }

    public async Task<DataSharingRequestDto> SetPriceAsync(Guid requestId, SetPriceDto dto, Guid userId)
    {
        // 1. Validate request
        if (requestId == Guid.Empty)
        {
            throw new BusinessException("DP-422", "RequestId is required");
        }

        // 2. Fetch DataSharingRequest
        DataSharingRequest? dataSharingRequest;
        try
        {
            dataSharingRequest = await GetByIdAsync(requestId);
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error retrieving data sharing request: {ex.Message}");
        }

        if (dataSharingRequest == null)
        {
            throw new TechnicalException("DP-404", "Data sharing request not found");
        }

        // 3. Authorization Check - validate userId matches OwnerId (owner sets price)
        if (userId != dataSharingRequest.OwnerId)
        {
            throw new TechnicalException("DP-401", "Only the data owner can set the price");
        }

        // 4. Update Entity
        dataSharingRequest.Price = dto.Price;
        dataSharingRequest.Changed = DateTime.UtcNow;

        // 5. Update in database
        try
        {
            await UpdateEscrowFieldsAsync(dataSharingRequest);
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error setting price: {ex.Message}");
        }

        // 6. Re-fetch and map to DataSharingRequestDto
        var updated = await GetByIdAsync(requestId);
        var result = MapToDto(updated!);

        // 7. Return
        return result;
    }

    private DataSharingRequestDto MapToDto(DataSharingRequest entity)
    {
        return new DataSharingRequestDto
        {
            Id = entity.Id,
            RequestorId = entity.RequestorId,
            OwnerId = entity.OwnerId,
            DatasetId = entity.DatasetId,
            Status = entity.Status,
            Purpose = entity.Purpose,
            Created = entity.Created,
            Changed = entity.Changed,
            MagnetUri = entity.MagnetUri,
            TransferStatus = entity.TransferStatus,
            SeedingStartedAt = entity.SeedingStartedAt,
            DownloadCompletedAt = entity.DownloadCompletedAt,
            HashLock = entity.HashLock,
            EscrowTxHash = entity.EscrowTxHash,
            Price = entity.Price,
            EscrowSecret = entity.EscrowSecret,
            EscrowState = entity.EscrowState,
            EscrowExpiry = entity.EscrowExpiry,
            BuyerConfirmedAt = entity.BuyerConfirmedAt,
            ClaimTxHash = entity.ClaimTxHash
        };
    }

    private async Task UpdateEscrowFieldsAsync(DataSharingRequest request)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = @"
            UPDATE ""DataSharingRequests""
            SET ""HashLock"" = @HashLock,
                ""EscrowTxHash"" = @EscrowTxHash,
                ""EscrowSecret"" = @EscrowSecret,
                ""Price"" = @Price,
                ""EscrowState"" = @EscrowState,
                ""EscrowExpiry"" = @EscrowExpiry,
                ""BuyerConfirmedAt"" = @BuyerConfirmedAt,
                ""ClaimTxHash"" = @ClaimTxHash,
                ""Changed"" = @Changed
            WHERE ""Id"" = @Id";
        await connection.ExecuteAsync(sql, request);
    }

    private async Task UpdateTransferStatusAsync(DataSharingRequest request)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = @"
            UPDATE ""DataSharingRequests""
            SET ""MagnetUri"" = @MagnetUri,
                ""TransferStatus"" = @TransferStatus,
                ""Status"" = @Status,
                ""SeedingStartedAt"" = @SeedingStartedAt,
                ""DownloadCompletedAt"" = @DownloadCompletedAt,
                ""Changed"" = @Changed
            WHERE ""Id"" = @Id";
        await connection.ExecuteAsync(sql, request);
    }

    public async Task<DataSharingRequestDto?> GetByIdAsync(Guid requestId, Guid userId)
    {
        // 1. Validate request
        if (requestId == Guid.Empty)
        {
            throw new BusinessException("DP-422", "RequestId is required");
        }

        // 2. Validate userId
        if (userId == Guid.Empty)
        {
            throw new BusinessException("DP-422", "UserId is required");
        }

        // 3. Authorization Check
        var isAuthorized = await _authorizationService.AuthorizeAsync(userId, "List");
        if (!isAuthorized)
        {
            throw new TechnicalException("DP-401", "User is not authorized to perform this operation");
        }

        // 4. Fetch DataSharingRequest
        DataSharingRequest? dataSharingRequest;
        try
        {
            dataSharingRequest = await GetByIdAsync(requestId);
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error retrieving data sharing request: {ex.Message}");
        }

        if (dataSharingRequest == null)
        {
            return null;
        }

        // 5. Verify user has access (must be Requestor or Owner)
        if (userId != dataSharingRequest.RequestorId && userId != dataSharingRequest.OwnerId)
        {
            throw new TechnicalException("DP-401", "You do not have access to this request");
        }

        // 6. Fetch joined data for complete DTO
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = @"
            SELECT
                dsr.""Id"",
                dsr.""RequestorId"",
                dsr.""OwnerId"",
                dsr.""DatasetId"",
                dsr.""Status"",
                dsr.""Purpose"",
                dsr.""Created"",
                dsr.""Changed"",
                dsr.""MagnetUri"",
                dsr.""TransferStatus"",
                dsr.""SeedingStartedAt"",
                dsr.""DownloadCompletedAt"",
                dsr.""HashLock"",
                dsr.""EscrowTxHash"",
                dsr.""EscrowSecret"",
                dsr.""EscrowState"",
                dsr.""EscrowExpiry"",
                dsr.""BuyerConfirmedAt"",
                dsr.""ClaimTxHash"",
                ds.""Name"" as DatasetName,
                dt.""Name"" as DatasetType,
                COALESCE(dsr.""Price"", ms.""Price"") as Price,
                owner.""Username"" as OwnerUsername,
                requestor.""Username"" as RequestorUsername
            FROM ""DataSharingRequests"" dsr
            LEFT JOIN ""Datasets"" ds ON dsr.""DatasetId"" = ds.""Id""
            LEFT JOIN ""DatasetTypes"" dt ON ds.""DatasetTypeId"" = dt.""Id""
            LEFT JOIN ""MonetizationSettings"" ms ON dsr.""DatasetId"" = ms.""DatasetId""
            LEFT JOIN ""Users"" owner ON dsr.""OwnerId"" = owner.""Id""
            LEFT JOIN ""Users"" requestor ON dsr.""RequestorId"" = requestor.""Id""
            WHERE dsr.""Id"" = @RequestId";

        var extendedRequest = await connection.QueryFirstOrDefaultAsync<DataSharingRequestExtended>(
            sql,
            new { RequestId = requestId });

        if (extendedRequest == null)
        {
            return null;
        }

        // 7. Map to DataSharingRequestDto
        var result = new DataSharingRequestDto
        {
            Id = extendedRequest.Id,
            RequestorId = extendedRequest.RequestorId,
            OwnerId = extendedRequest.OwnerId,
            DatasetId = extendedRequest.DatasetId,
            Status = extendedRequest.Status,
            Purpose = extendedRequest.Purpose,
            Created = extendedRequest.Created,
            Changed = extendedRequest.Changed,
            MagnetUri = extendedRequest.MagnetUri,
            TransferStatus = extendedRequest.TransferStatus,
            SeedingStartedAt = extendedRequest.SeedingStartedAt,
            DownloadCompletedAt = extendedRequest.DownloadCompletedAt,
            HashLock = extendedRequest.HashLock,
            EscrowTxHash = extendedRequest.EscrowTxHash,
            EscrowSecret = extendedRequest.EscrowSecret,
            EscrowState = extendedRequest.EscrowState,
            EscrowExpiry = extendedRequest.EscrowExpiry,
            BuyerConfirmedAt = extendedRequest.BuyerConfirmedAt,
            ClaimTxHash = extendedRequest.ClaimTxHash,
            DatasetName = extendedRequest.DatasetName,
            DatasetType = extendedRequest.DatasetType,
            Price = extendedRequest.Price,
            OwnerUsername = extendedRequest.OwnerUsername,
            RequestorUsername = extendedRequest.RequestorUsername
        };

        // 8. Return
        return result;
    }
}
