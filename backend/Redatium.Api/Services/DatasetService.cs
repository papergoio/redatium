using Dapper;
using Npgsql;
using Redatium.Api.Common.Exceptions;
using Redatium.Api.DTOs.Dataset;
using Redatium.Api.Entities.Dataset;
using Redatium.Api.Interfaces;

namespace Redatium.Api.Services;

public class DatasetService : IDatasetService
{
    private readonly string _connectionString;
    private readonly IAuthorizationService _authorizationService;

    public DatasetService(
        IConfiguration configuration,
        IAuthorizationService authorizationService)
    {
        _connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("Connection string 'DefaultConnection' not found.");
        _authorizationService = authorizationService;
    }

    public async Task<DatasetDto> GetByIdAsync(Guid datasetId, Guid userId)
    {
        // 1. Validate parameters
        if (datasetId == Guid.Empty)
        {
            throw new BusinessException("DP-422", "DatasetId is required");
        }

        if (userId == Guid.Empty)
        {
            throw new BusinessException("DP-422", "UserId is required");
        }

        // 2. Authorization Check
        var isAuthorized = await _authorizationService.AuthorizeAsync(userId, "Read");
        if (!isAuthorized)
        {
            throw new TechnicalException("DP-401", "User is not authorized to perform this operation");
        }

        // 3. Fetch dataset with type information
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = @"
            SELECT
                d.""Id"",
                d.""OwnerId"",
                d.""Name"",
                d.""Description"",
                d.""DatasetTypeId"",
                d.""SourceInfo"",
                d.""QualityScore"",
                d.""Created"",
                d.""Changed"",
                dt.""Name"" as TypeName,
                dt.""MachineName"" as TypeMachineName
            FROM ""Datasets"" d
            LEFT JOIN ""DatasetTypes"" dt ON d.""DatasetTypeId"" = dt.""Id""
            WHERE d.""Id"" = @DatasetId";

        var dataset = await connection.QueryFirstOrDefaultAsync<dynamic>(sql, new { DatasetId = datasetId });

        if (dataset == null)
        {
            throw new BusinessException("DP-404", "Dataset not found");
        }

        // 4. Check authorization - user must be owner OR have approved request
        if (dataset.OwnerId != userId)
        {
            // Check if user has an approved request for this dataset
            var requestSql = @"
                SELECT COUNT(*)
                FROM ""DataSharingRequests""
                WHERE ""DatasetId"" = @DatasetId
                AND ""RequestorId"" = @UserId
                AND ""Status"" = 'approved'";

            var hasApprovedRequest = await connection.ExecuteScalarAsync<int>(requestSql, new { DatasetId = datasetId, UserId = userId });

            if (hasApprovedRequest == 0)
            {
                throw new TechnicalException("DP-403", "User does not have access to this dataset");
            }
        }

        // 5. Map to DatasetDto
        var result = new DatasetDto
        {
            Id = dataset.Id,
            OwnerId = dataset.OwnerId,
            Name = dataset.Name,
            Description = dataset.Description,
            DatasetTypeId = dataset.DatasetTypeId,
            Type = dataset.TypeName,
            TypeMachineName = dataset.TypeMachineName,
            SourceInfo = dataset.SourceInfo,
            QualityScore = dataset.QualityScore,
            Created = dataset.Created,
            Changed = dataset.Changed
        };

        return result;
    }

    public async Task<Common.PagedResult<BrowseDatasetDto>> ListAsync(Guid userId)
    {
        // 1. Validate userId
        if (userId == Guid.Empty)
        {
            throw new BusinessException("DP-422", "UserId is required");
        }

        // 2. Authorization Check
        var isAuthorized = await _authorizationService.AuthorizeAsync(userId, "List");
        if (!isAuthorized)
        {
            throw new TechnicalException("DP-401", "User is not authorized to perform this operation");
        }

        // 3. Fetch Datasets with marketplace statistics
        Common.PagedResult<BrowseDatasetDto> datasets;
        try
        {
            datasets = await GetByOwnerIdWithStatsAsync(userId);
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error retrieving datasets: {ex.Message}");
        }

        // 4. Return
        return datasets;
    }

    public async Task<DatasetDto> CreateAsync(CreateDatasetDto request, Guid userId)
    {
        // 1. Validate request
        if (request.OwnerId == Guid.Empty || string.IsNullOrWhiteSpace(request.Name))
        {
            throw new BusinessException("DP-422", "OwnerId and Name are required");
        }

        // 2. Authorization Check
        var isAuthorized = await _authorizationService.AuthorizeAsync(userId, "Create");
        if (!isAuthorized)
        {
            throw new TechnicalException("DP-401", "User is not authorized to perform this operation");
        }

        // 3. Check for existing Dataset
        var existingDataset = await GetByNameAndOwnerAsync(request.Name, request.OwnerId);
        if (existingDataset != null)
        {
            throw new BusinessException("DP-400", "A dataset with this name already exists for this owner");
        }

        // 4. Map CreateDatasetDto to Dataset
        var dataset = new Dataset
        {
            Id = Guid.NewGuid(),
            OwnerId = request.OwnerId,
            Name = request.Name,
            Description = request.Description,
            DatasetTypeId = request.DatasetTypeId,
            SourceInfo = request.SourceInfo,
            QualityScore = request.QualityScore,
            Created = DateTime.UtcNow,
            Changed = null
        };

        // 5. Perform Database Operation
        try
        {
            await InsertDatasetAsync(dataset);
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error inserting dataset: {ex.Message}");
        }

        // 6. Map to DatasetDto
        var result = new DatasetDto
        {
            Id = dataset.Id,
            OwnerId = dataset.OwnerId,
            Name = dataset.Name,
            Description = dataset.Description,
            DatasetTypeId = dataset.DatasetTypeId,
            Type = dataset.DatasetType?.Name,
            TypeMachineName = dataset.DatasetType?.MachineName,
            SourceInfo = dataset.SourceInfo,
            QualityScore = dataset.QualityScore,
            Created = dataset.Created,
            Changed = dataset.Changed
        };

        // 7. Return
        return result;
    }

    public async Task<DatasetDto> UpdateAsync(UpdateDatasetDto request, Guid userId)
    {
        // 1. Validate request
        if (request.Id == Guid.Empty || request.OwnerId == Guid.Empty)
        {
            throw new BusinessException("DP-422", "Id and OwnerId are required");
        }

        // 2. Authorization Check
        var isAuthorized = await _authorizationService.AuthorizeAsync(userId, "Update");
        if (!isAuthorized)
        {
            throw new TechnicalException("DP-401", "User is not authorized to perform this operation");
        }

        // 3. Fetch Dataset
        Dataset? dataset;
        try
        {
            dataset = await GetByIdAndOwnerAsync(request.Id, request.OwnerId);
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error retrieving dataset: {ex.Message}");
        }

        if (dataset == null)
        {
            throw new TechnicalException("DP-404", "Dataset not found");
        }

        // 4. Check for Name Conflict if name is being changed
        if (!string.IsNullOrWhiteSpace(request.Name) && request.Name != dataset.Name)
        {
            var conflictDataset = await GetByNameAndOwnerAsync(request.Name, request.OwnerId);
            if (conflictDataset != null)
            {
                throw new BusinessException("DP-400", "A dataset with this name already exists for this owner");
            }
        }

        // 5. Map UpdateDatasetDto to Dataset (conditional mapping)
        if (!string.IsNullOrWhiteSpace(request.Name))
        {
            dataset.Name = request.Name;
        }

        if (request.Description != null)
        {
            dataset.Description = request.Description;
        }

        if (request.DatasetTypeId.HasValue)
        {
            dataset.DatasetTypeId = request.DatasetTypeId;
        }

        if (request.SourceInfo != null)
        {
            dataset.SourceInfo = request.SourceInfo;
        }

        if (request.QualityScore.HasValue)
        {
            dataset.QualityScore = request.QualityScore.Value;
        }

        dataset.Changed = DateTime.UtcNow;

        // 6. Perform Database Operation
        try
        {
            await UpdateDatasetAsync(dataset);
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error updating dataset: {ex.Message}");
        }

        // 7. Map to DatasetDto
        var result = new DatasetDto
        {
            Id = dataset.Id,
            OwnerId = dataset.OwnerId,
            Name = dataset.Name,
            Description = dataset.Description,
            DatasetTypeId = dataset.DatasetTypeId,
            Type = dataset.DatasetType?.Name,
            TypeMachineName = dataset.DatasetType?.MachineName,
            SourceInfo = dataset.SourceInfo,
            QualityScore = dataset.QualityScore,
            Created = dataset.Created,
            Changed = dataset.Changed
        };

        // 8. Return
        return result;
    }

    public async Task<bool> DeleteAsync(Guid datasetId, Guid userId)
    {
        // 1. Validate parameters
        if (datasetId == Guid.Empty || userId == Guid.Empty)
        {
            throw new BusinessException("DP-422", "DatasetId and UserId are required");
        }

        // 2. Authorization Check
        var isAuthorized = await _authorizationService.AuthorizeAsync(userId, "Delete");
        if (!isAuthorized)
        {
            throw new TechnicalException("DP-401", "User is not authorized to perform this operation");
        }

        // 3. Fetch Dataset
        Dataset? dataset;
        try
        {
            dataset = await GetByIdAndOwnerAsync(datasetId, userId);
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error retrieving dataset: {ex.Message}");
        }

        if (dataset == null)
        {
            throw new TechnicalException("DP-404", "Dataset not found");
        }

        // 4. Perform Database Operation
        try
        {
            await DeleteDatasetAsync(datasetId, userId);
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error deleting dataset: {ex.Message}");
        }

        // 5. Return
        return true;
    }

    // Private repository methods

    private class DatasetWithTypeResult
    {
        public Guid Id { get; set; }
        public Guid OwnerId { get; set; }
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }
        public Guid? DatasetTypeId { get; set; }
        public string? SourceInfo { get; set; }
        public decimal? QualityScore { get; set; }
        public DateTime Created { get; set; }
        public DateTime? Changed { get; set; }
        public Guid? TypeId { get; set; }
        public string? TypeName { get; set; }
        public string? TypeMachineName { get; set; }
        public string? TypeDescription { get; set; }
        public DateTime? TypeCreated { get; set; }
        public DateTime? TypeChanged { get; set; }
    }

    private async Task<Common.PagedResult<Dataset>> GetByOwnerIdPagedAsync(Guid ownerId, ListDatasetRequestDto request)
    {
        using var connection = new NpgsqlConnection(_connectionString);

        // Build WHERE clause
        var whereConditions = new List<string> { "d.\"OwnerId\" = @OwnerId", "d.\"Status\" = 'active'" };
        var parameters = new DynamicParameters();
        parameters.Add("OwnerId", ownerId);

        if (request.DatasetTypeId.HasValue)
        {
            whereConditions.Add("d.\"DatasetTypeId\" = @DatasetTypeId");
            parameters.Add("DatasetTypeId", request.DatasetTypeId.Value);
        }

        if (!string.IsNullOrWhiteSpace(request.SearchTerm))
        {
            whereConditions.Add("(d.\"Name\" ILIKE @SearchTerm OR d.\"Description\" ILIKE @SearchTerm)");
            parameters.Add("SearchTerm", $"%{request.SearchTerm}%");
        }

        var whereClause = string.Join(" AND ", whereConditions);

        // Build ORDER BY clause
        var sortField = !string.IsNullOrWhiteSpace(request.SortField) ? request.SortField : "Created";
        var sortOrder = !string.IsNullOrWhiteSpace(request.SortOrder) && request.SortOrder.ToUpper() == "ASC" ? "ASC" : "DESC";
        var orderByClause = $"d.\"{sortField}\" {sortOrder}";

        // Count total records
        var countSql = $@"SELECT COUNT(*) FROM ""Datasets"" d WHERE {whereClause}";
        var totalRecords = await connection.ExecuteScalarAsync<int>(countSql, parameters);

        // Fetch paginated records
        parameters.Add("PageLimit", request.PageLimit);
        parameters.Add("PageOffset", request.PageOffset);

        var sql = $@"
            SELECT d.""Id"", d.""OwnerId"", d.""Name"", d.""Description"", d.""DatasetTypeId"",
                   d.""SourceInfo"", d.""QualityScore"", d.""Created"", d.""Changed"",
                   dt.""Id"" as TypeId, dt.""Name"" as TypeName, dt.""MachineName"" as TypeMachineName,
                   dt.""Description"" as TypeDescription, dt.""Created"" as TypeCreated, dt.""Changed"" as TypeChanged
            FROM ""Datasets"" d
            LEFT JOIN ""DatasetTypes"" dt ON d.""DatasetTypeId"" = dt.""Id""
            WHERE {whereClause}
            ORDER BY {orderByClause}
            LIMIT @PageLimit OFFSET @PageOffset";

        var results = await connection.QueryAsync<DatasetWithTypeResult>(sql, parameters);

        var datasets = new List<Dataset>();
        foreach (var row in results)
        {
            var dataset = new Dataset
            {
                Id = row.Id,
                OwnerId = row.OwnerId,
                Name = row.Name,
                Description = row.Description,
                DatasetTypeId = row.DatasetTypeId,
                SourceInfo = row.SourceInfo,
                QualityScore = row.QualityScore,
                Created = row.Created,
                Changed = row.Changed
            };

            if (row.TypeId != null)
            {
                dataset.DatasetType = new DatasetType
                {
                    Id = row.TypeId.Value,
                    Name = row.TypeName ?? string.Empty,
                    MachineName = row.TypeMachineName ?? string.Empty,
                    Description = row.TypeDescription,
                    Created = row.TypeCreated ?? DateTime.UtcNow,
                    Changed = row.TypeChanged
                };
            }

            datasets.Add(dataset);
        }

        return new Common.PagedResult<Dataset>
        {
            Records = datasets,
            TotalRecords = totalRecords
        };
    }

    private async Task<List<Dataset>> GetByOwnerIdAsync(Guid ownerId)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = @"
            SELECT d.""Id"", d.""OwnerId"", d.""Name"", d.""Description"", d.""DatasetTypeId"",
                   d.""SourceInfo"", d.""QualityScore"", d.""Created"", d.""Changed"",
                   dt.""Id"" as TypeId, dt.""Name"" as TypeName, dt.""MachineName"" as TypeMachineName,
                   dt.""Description"" as TypeDescription, dt.""Created"" as TypeCreated, dt.""Changed"" as TypeChanged
            FROM ""Datasets"" d
            LEFT JOIN ""DatasetTypes"" dt ON d.""DatasetTypeId"" = dt.""Id""
            WHERE d.""OwnerId"" = @OwnerId";

        var results = await connection.QueryAsync<DatasetWithTypeResult>(sql, new { OwnerId = ownerId });

        var datasets = new List<Dataset>();
        foreach (var row in results)
        {
            var dataset = new Dataset
            {
                Id = row.Id,
                OwnerId = row.OwnerId,
                Name = row.Name,
                Description = row.Description,
                DatasetTypeId = row.DatasetTypeId,
                SourceInfo = row.SourceInfo,
                QualityScore = row.QualityScore,
                Created = row.Created,
                Changed = row.Changed
            };

            if (row.TypeId != null)
            {
                dataset.DatasetType = new DatasetType
                {
                    Id = row.TypeId.Value,
                    Name = row.TypeName ?? string.Empty,
                    MachineName = row.TypeMachineName ?? string.Empty,
                    Description = row.TypeDescription,
                    Created = row.TypeCreated ?? DateTime.UtcNow,
                    Changed = row.TypeChanged
                };
            }

            datasets.Add(dataset);
        }

        return datasets;
    }

    private async Task<Common.PagedResult<BrowseDatasetDto>> GetByOwnerIdWithStatsAsync(Guid ownerId)
    {
        using var connection = new NpgsqlConnection(_connectionString);

        // Count total records
        var countSql = @"
            SELECT COUNT(DISTINCT d.""Id"")
            FROM ""Datasets"" d
            WHERE d.""OwnerId"" = @OwnerId";

        var totalRecords = await connection.ExecuteScalarAsync<int>(countSql, new { OwnerId = ownerId });

        // Fetch datasets with marketplace statistics
        var sql = @"
            SELECT
                d.""Id"",
                d.""OwnerId"",
                u.""Username"" as ""OwnerUsername"",
                d.""Name"",
                d.""Description"",
                d.""Created"",
                d.""QualityScore"",
                dt.""Name"" as ""Type"",
                dt.""MachineName"" as ""TypeMachineName"",
                COALESCE(AVG(df.""Rating""), 0) as ""AverageRating"",
                COALESCE(MAX(ms.""Price""), 0) as ""Price"",
                COALESCE(COUNT(DISTINCT CASE WHEN dtx.""Status"" = 'completed' THEN dtx.""Id"" END), 0) as ""TotalSales""
            FROM ""Datasets"" d
            LEFT JOIN ""Users"" u ON d.""OwnerId"" = u.""Id""
            LEFT JOIN ""DatasetTypes"" dt ON d.""DatasetTypeId"" = dt.""Id""
            LEFT JOIN ""DatasetFeedbacks"" df ON d.""Id"" = df.""DatasetId""
            LEFT JOIN ""MonetizationSettings"" ms ON d.""Id"" = ms.""DatasetId""
            LEFT JOIN ""DataTransactions"" dtx ON d.""Id"" = dtx.""DatasetId""
            WHERE d.""OwnerId"" = @OwnerId
            GROUP BY d.""Id"", d.""OwnerId"", u.""Username"", d.""Name"", d.""Description"", d.""Created"", d.""QualityScore"",
                     dt.""Name"", dt.""MachineName""
            ORDER BY d.""Created"" DESC";

        var datasets = await connection.QueryAsync<BrowseDatasetDto>(sql, new { OwnerId = ownerId });

        return new Common.PagedResult<BrowseDatasetDto>
        {
            Records = datasets.ToList(),
            TotalRecords = totalRecords
        };
    }

    private async Task<Dataset?> GetByIdAndOwnerAsync(Guid id, Guid ownerId)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = "SELECT * FROM \"Datasets\" WHERE \"Id\" = @Id AND \"OwnerId\" = @OwnerId AND \"Status\" = 'active'";
        return await connection.QueryFirstOrDefaultAsync<Dataset>(sql, new { Id = id, OwnerId = ownerId });
    }

    private async Task<Dataset?> GetByIdOnlyAsync(Guid id)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = "SELECT * FROM \"Datasets\" WHERE \"Id\" = @Id AND \"Status\" = 'active'";
        return await connection.QueryFirstOrDefaultAsync<Dataset>(sql, new { Id = id });
    }

    private async Task<Dataset?> GetByNameAndOwnerAsync(string name, Guid ownerId)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = "SELECT * FROM \"Datasets\" WHERE \"Name\" = @Name AND \"OwnerId\" = @OwnerId AND \"Status\" = 'active'";
        return await connection.QueryFirstOrDefaultAsync<Dataset>(sql, new { Name = name, OwnerId = ownerId });
    }

    private async Task InsertDatasetAsync(Dataset dataset)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = @"
            INSERT INTO ""Datasets""
            (""Id"", ""OwnerId"", ""Name"", ""Description"", ""DatasetTypeId"", ""SourceInfo"", ""QualityScore"", ""Status"", ""Created"", ""Changed"")
            VALUES
            (@Id, @OwnerId, @Name, @Description, @DatasetTypeId, @SourceInfo, @QualityScore, @Status, @Created, @Changed)";
        await connection.ExecuteAsync(sql, dataset);
    }

    private async Task UpdateDatasetAsync(Dataset dataset)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = @"
            UPDATE ""Datasets""
            SET ""Name"" = @Name,
                ""Description"" = @Description,
                ""DatasetTypeId"" = @DatasetTypeId,
                ""SourceInfo"" = @SourceInfo,
                ""QualityScore"" = @QualityScore,
                ""Status"" = @Status,
                ""Changed"" = @Changed
            WHERE ""Id"" = @Id";
        await connection.ExecuteAsync(sql, dataset);
    }

    private async Task DeleteDatasetAsync(Guid id, Guid ownerId)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        // Soft delete: mark as deleted instead of physically removing
        var sql = @"
            UPDATE ""Datasets""
            SET ""Status"" = 'deleted',
                ""DeletedAt"" = @DeletedAt,
                ""Changed"" = @Changed
            WHERE ""Id"" = @Id AND ""OwnerId"" = @OwnerId AND ""Status"" = 'active'";
        await connection.ExecuteAsync(sql, new { Id = id, OwnerId = ownerId, DeletedAt = DateTime.UtcNow, Changed = DateTime.UtcNow });
    }

    public async Task<Common.PagedResult<BrowseDatasetDto>> BrowseAsync(BrowseDatasetRequestDto request, Guid userId)
    {
        // 1. Validate userId
        if (userId == Guid.Empty)
        {
            throw new BusinessException("DP-422", "UserId is required");
        }

        // 2. Authorization Check
        var isAuthorized = await _authorizationService.AuthorizeAsync(userId, "Browse");
        if (!isAuthorized)
        {
            throw new TechnicalException("DP-401", "User is not authorized to perform this operation");
        }

        using var connection = new NpgsqlConnection(_connectionString);

        // 3. Build WHERE clause dynamically
        var whereConditions = new List<string> { "1=1" };
        var parameters = new DynamicParameters();

        if (request.DatasetTypeId.HasValue)
        {
            whereConditions.Add("d.\"DatasetTypeId\" = @DatasetTypeId");
            parameters.Add("DatasetTypeId", request.DatasetTypeId.Value);
        }

        if (request.CreatedFrom.HasValue)
        {
            whereConditions.Add("d.\"Created\" >= @CreatedFrom");
            parameters.Add("CreatedFrom", request.CreatedFrom.Value);
        }

        if (request.CreatedTo.HasValue)
        {
            whereConditions.Add("d.\"Created\" <= @CreatedTo");
            parameters.Add("CreatedTo", request.CreatedTo.Value);
        }

        if (!string.IsNullOrWhiteSpace(request.SearchTerm))
        {
            whereConditions.Add("(d.\"Name\" ILIKE @SearchTerm OR d.\"Description\" ILIKE @SearchTerm)");
            parameters.Add("SearchTerm", $"%{request.SearchTerm}%");
        }

        var whereClause = string.Join(" AND ", whereConditions);

        // 4. Build main query with aggregations
        var sql = $@"
            SELECT
                d.""Id"",
                d.""OwnerId"",
                u.""Username"" as ""OwnerUsername"",
                d.""Name"",
                d.""Description"",
                d.""Created"",
                d.""QualityScore"",
                dt.""Name"" as ""Type"",
                dt.""MachineName"" as ""TypeMachineName"",
                COALESCE(AVG(df.""Rating""), 0) as ""AverageRating"",
                COALESCE(MAX(ms.""Price""), 0) as ""Price"",
                COALESCE(COUNT(DISTINCT CASE WHEN dtx.""Status"" = 'completed' THEN dtx.""Id"" END), 0) as ""TotalSales""
            FROM ""Datasets"" d
            LEFT JOIN ""Users"" u ON d.""OwnerId"" = u.""Id""
            LEFT JOIN ""DatasetTypes"" dt ON d.""DatasetTypeId"" = dt.""Id""
            LEFT JOIN ""DatasetFeedbacks"" df ON d.""Id"" = df.""DatasetId""
            LEFT JOIN ""MonetizationSettings"" ms ON d.""Id"" = ms.""DatasetId""
            LEFT JOIN ""DataTransactions"" dtx ON d.""Id"" = dtx.""DatasetId""
            WHERE {whereClause}
            GROUP BY d.""Id"", d.""OwnerId"", u.""Username"", d.""Name"", d.""Description"", d.""Created"", d.""QualityScore"",
                     dt.""Name"", dt.""MachineName""";

        // 5. Add rating filter (must be after GROUP BY)
        if (request.MinRating.HasValue)
        {
            sql += $" HAVING AVG(df.\"Rating\") >= @MinRating";
            parameters.Add("MinRating", request.MinRating.Value);
        }

        // 6. Add ORDER BY
        var sortField = request.SortField?.ToLower() switch
        {
            "name" => "d.\"Name\"",
            "rating" => "\"AverageRating\"",
            "price" => "\"Price\"",
            "quality" => "d.\"QualityScore\"",
            _ => "d.\"Created\""
        };
        var sortOrder = !string.IsNullOrWhiteSpace(request.SortOrder) && request.SortOrder.ToUpper() == "ASC" ? "ASC" : "DESC";
        sql += $" ORDER BY {sortField} {sortOrder}";

        // 7. Get total count before pagination
        var countSql = $@"
            SELECT COUNT(DISTINCT d.""Id"")
            FROM ""Datasets"" d
            LEFT JOIN ""DatasetTypes"" dt ON d.""DatasetTypeId"" = dt.""Id""
            LEFT JOIN ""DatasetFeedbacks"" df ON d.""Id"" = df.""DatasetId""
            LEFT JOIN ""MonetizationSettings"" ms ON d.""Id"" = ms.""DatasetId""
            LEFT JOIN ""DataTransactions"" dtx ON d.""Id"" = dtx.""DatasetId""
            WHERE {whereClause}";

        if (request.MinRating.HasValue)
        {
            countSql += " GROUP BY d.\"Id\" HAVING AVG(df.\"Rating\") >= @MinRating";
        }

        int totalRecords;
        if (request.MinRating.HasValue)
        {
            // For HAVING clause, we need to count the groups
            var countResult = await connection.ExecuteScalarAsync<int?>($"SELECT COUNT(*) FROM ({countSql}) as subquery", parameters);
            totalRecords = countResult ?? 0;
        }
        else
        {
            totalRecords = await connection.ExecuteScalarAsync<int>(countSql, parameters);
        }

        // 8. Add LIMIT and OFFSET for pagination
        sql += " LIMIT @PageLimit OFFSET @PageOffset";
        parameters.Add("PageLimit", request.PageLimit);
        parameters.Add("PageOffset", request.PageOffset);

        // 9. Execute query
        var datasets = await connection.QueryAsync<BrowseDatasetDto>(sql, parameters);

        return new Common.PagedResult<BrowseDatasetDto>
        {
            Records = datasets.ToList(),
            TotalRecords = totalRecords
        };
    }

    public async Task<List<DatasetTypeDto>> GetTypesAsync()
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = @"
            SELECT
                ""Id"",
                ""Name"",
                ""MachineName"",
                ""Description""
            FROM ""DatasetTypes""
            ORDER BY ""Name"" ASC";

        var types = await connection.QueryAsync<DatasetTypeDto>(sql);
        return types.ToList();
    }
}
