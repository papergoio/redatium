using Dapper;
using Npgsql;
using Redatium.Api.Common.Exceptions;
using Redatium.Api.DTOs.Notification;
using Redatium.Api.Entities.Notification;
using Redatium.Api.Interfaces;

namespace Redatium.Api.Services;

public class NotificationService : INotificationService
{
    private readonly string _connectionString;
    private readonly IAuthorizationService _authorizationService;

    public NotificationService(
        IConfiguration configuration,
        IAuthorizationService authorizationService)
    {
        _connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("Connection string 'DefaultConnection' not found.");
        _authorizationService = authorizationService;
    }

    public async Task<ReturnListNotificationDto> ListAsync(NotificationListRequestDto request, Guid userId)
    {
        // 1. Validate userId
        if (userId == Guid.Empty)
        {
            throw new BusinessException("DP-422", "UserId is required");
        }

        // 2. Validate pagination parameters
        if (request.PageLimit <= 0)
        {
            request.PageLimit = 10;
        }
        if (request.PageOffset < 0)
        {
            request.PageOffset = 0;
        }

        // 3. Authorization Check
        var isAuthorized = await _authorizationService.AuthorizeAsync(userId, "List");
        if (!isAuthorized)
        {
            throw new TechnicalException("DP-401", "User is not authorized to perform this operation");
        }

        // 4. Fetch Notifications with pagination
        Common.PagedResult<Notification> pagedResult;
        try
        {
            pagedResult = await GetByUserIdPagedAsync(userId, request);
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error retrieving notifications: {ex.Message}");
        }

        // 5. Map to NotificationDto
        var notificationDtos = pagedResult.Records.Select(n => new NotificationDto
        {
            Id = n.Id,
            UserId = n.UserId,
            Type = n.Type,
            Message = n.Message,
            Status = n.Status,
            Created = n.Created,
            Changed = n.Changed
        }).ToList();

        // 6. Build response with metadata
        var result = new ReturnListNotificationDto
        {
            Data = notificationDtos,
            Metadata = new DTOs.DataSource.MetadataDto
            {
                PageLimit = request.PageLimit,
                PageOffset = request.PageOffset,
                Total = pagedResult.TotalRecords
            }
        };

        // 7. Return
        return result;
    }

    public async Task<NotificationDto> ReadAsync(Guid userId, Guid notificationId)
    {
        // 1. Validate parameters
        if (userId == Guid.Empty)
        {
            throw new BusinessException("DP-422", "UserId is required");
        }

        if (notificationId == Guid.Empty)
        {
            throw new BusinessException("DP-422", "NotificationId is required");
        }

        // 2. Authorization Check
        var isAuthorized = await _authorizationService.AuthorizeAsync(userId, "Read");
        if (!isAuthorized)
        {
            throw new TechnicalException("DP-401", "User is not authorized to perform this operation");
        }

        // 3. Fetch Notification
        Notification? notification;
        try
        {
            notification = await GetByIdAsync(notificationId, userId);
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error retrieving notification: {ex.Message}");
        }

        if (notification == null)
        {
            throw new TechnicalException("DP-404", "Notification not found");
        }

        // 4. Update Notification
        notification.Status = "read";
        notification.Changed = DateTime.UtcNow;

        try
        {
            await UpdateAsync(notification);
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error updating notification: {ex.Message}");
        }

        // 5. Map to NotificationDto
        var notificationDto = new NotificationDto
        {
            Id = notification.Id,
            UserId = notification.UserId,
            Type = notification.Type,
            Message = notification.Message,
            Status = notification.Status,
            Created = notification.Created,
            Changed = notification.Changed
        };

        // 6. Return
        return notificationDto;
    }

    // Internal method for creating notifications (to be used by other services)
    internal async Task<NotificationDto> CreateAsync(CreateNotificationDto request)
    {
        // Validate request
        if (request.UserId == Guid.Empty ||
            string.IsNullOrWhiteSpace(request.Type) ||
            string.IsNullOrWhiteSpace(request.Message) ||
            string.IsNullOrWhiteSpace(request.Status))
        {
            throw new BusinessException("DP-422", "UserId, Type, Message, and Status are required");
        }

        // Map to Notification
        var notification = new Notification
        {
            Id = Guid.NewGuid(),
            UserId = request.UserId,
            Type = request.Type,
            Message = request.Message,
            Status = request.Status,
            Created = DateTime.UtcNow,
            Changed = null
        };

        // Insert into database
        try
        {
            await InsertAsync(notification);
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error creating notification: {ex.Message}");
        }

        // Map to NotificationDto
        var notificationDto = new NotificationDto
        {
            Id = notification.Id,
            UserId = notification.UserId,
            Type = notification.Type,
            Message = notification.Message,
            Status = notification.Status,
            Created = notification.Created,
            Changed = notification.Changed
        };

        return notificationDto;
    }

    // Private database repository methods

    private async Task<Common.PagedResult<Notification>> GetByUserIdPagedAsync(Guid userId, NotificationListRequestDto request)
    {
        using var connection = new NpgsqlConnection(_connectionString);

        // Build WHERE clause
        var whereConditions = new List<string> { "\"UserId\" = @UserId" };
        var parameters = new DynamicParameters();
        parameters.Add("UserId", userId);

        if (request.IsRead.HasValue)
        {
            var status = request.IsRead.Value ? "read" : "unread";
            whereConditions.Add("\"Status\" = @Status");
            parameters.Add("Status", status);
        }

        if (!string.IsNullOrWhiteSpace(request.SearchTerm))
        {
            whereConditions.Add("(\"Type\" ILIKE @SearchTerm OR \"Message\" ILIKE @SearchTerm)");
            parameters.Add("SearchTerm", $"%{request.SearchTerm}%");
        }

        var whereClause = string.Join(" AND ", whereConditions);

        // Build ORDER BY clause
        var sortField = !string.IsNullOrWhiteSpace(request.SortField) ? request.SortField : "Created";
        var sortOrder = !string.IsNullOrWhiteSpace(request.SortOrder) && request.SortOrder.ToUpper() == "ASC" ? "ASC" : "DESC";
        var orderByClause = $"\"{sortField}\" {sortOrder}";

        // Count total records
        var countSql = $@"SELECT COUNT(*) FROM ""Notifications"" WHERE {whereClause}";
        var totalRecords = await connection.ExecuteScalarAsync<int>(countSql, parameters);

        // Fetch paginated records
        parameters.Add("PageLimit", request.PageLimit);
        parameters.Add("PageOffset", request.PageOffset);

        var sql = $@"
            SELECT * FROM ""Notifications""
            WHERE {whereClause}
            ORDER BY {orderByClause}
            LIMIT @PageLimit OFFSET @PageOffset";

        var notifications = await connection.QueryAsync<Notification>(sql, parameters);

        return new Common.PagedResult<Notification>
        {
            Records = notifications.ToList(),
            TotalRecords = totalRecords
        };
    }

    private async Task<List<Notification>> GetByUserIdAsync(Guid userId)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = @"
            SELECT * FROM ""Notifications""
            WHERE ""UserId"" = @UserId
            ORDER BY ""Created"" DESC";
        var notifications = await connection.QueryAsync<Notification>(sql, new { UserId = userId });
        return notifications.ToList();
    }

    private async Task<Notification?> GetByIdAsync(Guid notificationId, Guid userId)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = @"
            SELECT * FROM ""Notifications""
            WHERE ""Id"" = @NotificationId AND ""UserId"" = @UserId";
        return await connection.QueryFirstOrDefaultAsync<Notification>(
            sql,
            new { NotificationId = notificationId, UserId = userId });
    }

    private async Task InsertAsync(Notification notification)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = @"
            INSERT INTO ""Notifications""
            (""Id"", ""UserId"", ""Type"", ""Message"", ""Status"", ""Created"", ""Changed"")
            VALUES
            (@Id, @UserId, @Type, @Message, @Status, @Created, @Changed)";
        await connection.ExecuteAsync(sql, notification);
    }

    private async Task UpdateAsync(Notification notification)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = @"
            UPDATE ""Notifications""
            SET ""Status"" = @Status,
                ""Changed"" = @Changed
            WHERE ""Id"" = @Id";
        await connection.ExecuteAsync(sql, notification);
    }
}
