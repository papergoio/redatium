using Dapper;
using Npgsql;
using Redatium.Api.Common.Exceptions;
using Redatium.Api.DTOs.DataTransaction;
using Redatium.Api.DTOs.Monetization;
using Redatium.Api.Entities.DataTransaction;
using Redatium.Api.Entities.Monetization;
using Redatium.Api.Interfaces;

namespace Redatium.Api.Services;

public class DataTransactionService : IDataTransactionService
{
    private readonly string _connectionString;
    private readonly IAuthorizationService _authorizationService;
    private readonly IBlockchainService _blockchainService;
    private readonly ILogger<DataTransactionService> _logger;

    public DataTransactionService(
        IConfiguration configuration,
        IAuthorizationService authorizationService,
        IBlockchainService blockchainService,
        ILogger<DataTransactionService> logger)
    {
        _connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("Connection string 'DefaultConnection' not found.");
        _authorizationService = authorizationService;
        _blockchainService = blockchainService;
        _logger = logger;
    }

    public async Task<ReturnListDataTransactionDto> ListAsync(ListDataTransactionRequestDto request, Guid userId)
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

        // 4. Fetch DataTransactions where user is buyer or seller with pagination
        Common.PagedResult<DataTransactionWithDatasetResult> pagedResult;
        try
        {
            pagedResult = await GetByUserIdWithDatasetPagedAsync(userId, request);
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error retrieving data transactions: {ex.Message}");
        }

        // 5. Map to DTOs
        var transactionDtos = pagedResult.Records.Select(t => new DataTransactionDto
        {
            Id = t.Id,
            BuyerId = t.BuyerId,
            SellerId = t.SellerId,
            DatasetId = t.DatasetId,
            DatasetName = t.DatasetName,
            DatasetType = t.DatasetType,
            Amount = t.Amount,
            Status = t.Status,
            BlockchainTx = t.BlockchainTx,
            Created = t.Created,
            Changed = t.Changed,
            BuyerUsername = t.BuyerUsername,
            SellerUsername = t.SellerUsername
        }).ToList();

        // 6. Build response with metadata
        var result = new ReturnListDataTransactionDto
        {
            Data = transactionDtos,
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

    public async Task<DataTransactionDto> CreateAsync(CreateDataTransactionDto request, Guid userId)
    {
        // 1. Validate request
        if (request.BuyerId == Guid.Empty ||
            request.SellerId == Guid.Empty ||
            request.DatasetId == Guid.Empty ||
            request.Amount <= 0)
        {
            throw new BusinessException("DP-422", "BuyerId, SellerId, DatasetId, and Amount (greater than 0) are required");
        }

        // 2. Authorization Check - user must be either buyer or seller
        if (userId != request.BuyerId && userId != request.SellerId)
        {
            throw new BusinessException("DP-422", "User must be either the buyer or seller of the transaction");
        }

        var isAuthorized = await _authorizationService.AuthorizeAsync(userId, "Create");
        if (!isAuthorized)
        {
            throw new TechnicalException("DP-401", "User is not authorized to perform this operation");
        }

        // 3. Fetch and Validate Dependencies
        // 3.1. Validate Dataset exists
        var datasetExists = await DatasetExistsAsync(request.DatasetId);
        if (!datasetExists)
        {
            throw new TechnicalException("DP-404", "Dataset not found");
        }

        // 3.2. Validate Buyer exists
        var buyerExists = await UserExistsAsync(request.BuyerId);
        if (!buyerExists)
        {
            throw new TechnicalException("DP-404", "Buyer user not found");
        }

        // 3.3. Validate Seller exists
        var sellerExists = await UserExistsAsync(request.SellerId);
        if (!sellerExists)
        {
            throw new TechnicalException("DP-404", "Seller user not found");
        }

        // 4. Map to entity
        var transaction = new DataTransaction
        {
            Id = Guid.NewGuid(),
            BuyerId = request.BuyerId,
            SellerId = request.SellerId,
            DatasetId = request.DatasetId,
            Amount = request.Amount,
            Status = "pending",
            BlockchainTx = null,
            Created = DateTime.UtcNow,
            Changed = null
        };

        // 5. Perform Database Operation
        try
        {
            await InsertTransactionAsync(transaction);
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error inserting data transaction: {ex.Message}");
        }

        // 6. Record Transaction on Blockchain (non-blocking)
        try
        {
            var blockchainTxHash = await _blockchainService.RecordTransactionAsync(transaction);

            if (!string.IsNullOrEmpty(blockchainTxHash))
            {
                // Update transaction with blockchain hash
                transaction.BlockchainTx = blockchainTxHash;
                transaction.Changed = DateTime.UtcNow;
                await UpdateTransactionAsync(transaction);

                _logger.LogInformation("Transaction {TransactionId} recorded on blockchain with hash {BlockchainTx}",
                    transaction.Id, blockchainTxHash);
            }
        }
        catch (Exception ex)
        {
            // Log error but do not block transaction creation
            _logger.LogError(ex, "Failed to record transaction {TransactionId} on blockchain. Transaction created but not recorded on chain.",
                transaction.Id);
        }

        // 7. Map to DTO and return
        var result = new DataTransactionDto
        {
            Id = transaction.Id,
            BuyerId = transaction.BuyerId,
            SellerId = transaction.SellerId,
            DatasetId = transaction.DatasetId,
            Amount = transaction.Amount,
            Status = transaction.Status,
            BlockchainTx = transaction.BlockchainTx,
            Created = transaction.Created,
            Changed = transaction.Changed
        };

        return result;
    }

    public async Task<BulkTransactionResultDto> CreateBulkAsync(CreateBulkDataTransactionDto request, Guid userId)
    {
        // 1. Validate request
        if (request.Transactions == null || request.Transactions.Count == 0)
        {
            throw new BusinessException("DP-422", "Transactions list cannot be empty");
        }

        var result = new BulkTransactionResultDto
        {
            Successful = new List<DataTransactionDto>(),
            Failed = new List<FailedTransactionDto>()
        };

        // 2. Process each transaction
        foreach (var transactionRequest in request.Transactions)
        {
            try
            {
                // Validate individual transaction
                if (transactionRequest.BuyerId == Guid.Empty ||
                    transactionRequest.SellerId == Guid.Empty ||
                    transactionRequest.DatasetId == Guid.Empty ||
                    transactionRequest.Amount <= 0)
                {
                    result.Failed.Add(new FailedTransactionDto
                    {
                        Transaction = transactionRequest,
                        ErrorCode = "DP-422",
                        ErrorMessage = "BuyerId, SellerId, DatasetId, and Amount (greater than 0) are required"
                    });
                    continue;
                }

                // Authorization Check - user must be either buyer or seller
                if (userId != transactionRequest.BuyerId && userId != transactionRequest.SellerId)
                {
                    result.Failed.Add(new FailedTransactionDto
                    {
                        Transaction = transactionRequest,
                        ErrorCode = "DP-422",
                        ErrorMessage = "User must be either the buyer or seller of the transaction"
                    });
                    continue;
                }

                // Check authorization (only first time)
                if (result.Successful.Count == 0 && result.Failed.Count == 0)
                {
                    var isAuthorized = await _authorizationService.AuthorizeAsync(userId, "Create");
                    if (!isAuthorized)
                    {
                        throw new TechnicalException("DP-401", "User is not authorized to perform this operation");
                    }
                }

                // Validate dependencies
                var datasetExists = await DatasetExistsAsync(transactionRequest.DatasetId);
                if (!datasetExists)
                {
                    result.Failed.Add(new FailedTransactionDto
                    {
                        Transaction = transactionRequest,
                        ErrorCode = "DP-404",
                        ErrorMessage = "Dataset not found"
                    });
                    continue;
                }

                var buyerExists = await UserExistsAsync(transactionRequest.BuyerId);
                if (!buyerExists)
                {
                    result.Failed.Add(new FailedTransactionDto
                    {
                        Transaction = transactionRequest,
                        ErrorCode = "DP-404",
                        ErrorMessage = "Buyer user not found"
                    });
                    continue;
                }

                var sellerExists = await UserExistsAsync(transactionRequest.SellerId);
                if (!sellerExists)
                {
                    result.Failed.Add(new FailedTransactionDto
                    {
                        Transaction = transactionRequest,
                        ErrorCode = "DP-404",
                        ErrorMessage = "Seller user not found"
                    });
                    continue;
                }

                // Map to entity
                var transaction = new DataTransaction
                {
                    Id = Guid.NewGuid(),
                    BuyerId = transactionRequest.BuyerId,
                    SellerId = transactionRequest.SellerId,
                    DatasetId = transactionRequest.DatasetId,
                    Amount = transactionRequest.Amount,
                    Status = "pending",
                    BlockchainTx = null, // Skip blockchain for now
                    Created = DateTime.UtcNow,
                    Changed = null
                };

                // Insert into database
                await InsertTransactionAsync(transaction);

                // Add to successful results
                result.Successful.Add(new DataTransactionDto
                {
                    Id = transaction.Id,
                    BuyerId = transaction.BuyerId,
                    SellerId = transaction.SellerId,
                    DatasetId = transaction.DatasetId,
                    Amount = transaction.Amount,
                    Status = transaction.Status,
                    BlockchainTx = transaction.BlockchainTx,
                    Created = transaction.Created,
                    Changed = transaction.Changed
                });

                _logger.LogInformation("Transaction {TransactionId} created successfully in bulk operation", transaction.Id);
            }
            catch (BusinessException ex)
            {
                result.Failed.Add(new FailedTransactionDto
                {
                    Transaction = transactionRequest,
                    ErrorCode = ex.Code,
                    ErrorMessage = ex.Description
                });
                _logger.LogWarning("Business exception for bulk transaction: {ErrorCode} - {ErrorMessage}", ex.Code, ex.Description);
            }
            catch (TechnicalException ex)
            {
                result.Failed.Add(new FailedTransactionDto
                {
                    Transaction = transactionRequest,
                    ErrorCode = ex.Code,
                    ErrorMessage = ex.Description
                });
                _logger.LogError("Technical exception for bulk transaction: {ErrorCode} - {ErrorMessage}", ex.Code, ex.Description);
            }
            catch (Exception ex)
            {
                result.Failed.Add(new FailedTransactionDto
                {
                    Transaction = transactionRequest,
                    ErrorCode = "DP-500",
                    ErrorMessage = $"Unexpected error: {ex.Message}"
                });
                _logger.LogError(ex, "Unexpected error creating bulk transaction");
            }
        }

        return result;
    }

    public async Task<DataTransactionDto> StatusAsync(Guid transactionId, Guid userId)
    {
        // 1. Validate parameters
        if (transactionId == Guid.Empty || userId == Guid.Empty)
        {
            throw new BusinessException("DP-422", "TransactionId and UserId are required");
        }

        // 2. Fetch DataTransaction
        DataTransaction? transaction;
        try
        {
            transaction = await GetByIdAsync(transactionId);
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error retrieving data transaction: {ex.Message}");
        }

        if (transaction == null)
        {
            throw new TechnicalException("DP-404", "Data transaction not found");
        }

        // 3. Authorization Check - user must be buyer or seller
        if (userId != transaction.BuyerId && userId != transaction.SellerId)
        {
            throw new BusinessException("DP-422", "User is not authorized to view this transaction");
        }

        // 4. Map to DTO and return
        var result = new DataTransactionDto
        {
            Id = transaction.Id,
            BuyerId = transaction.BuyerId,
            SellerId = transaction.SellerId,
            DatasetId = transaction.DatasetId,
            Amount = transaction.Amount,
            Status = transaction.Status,
            BlockchainTx = transaction.BlockchainTx,
            Created = transaction.Created,
            Changed = transaction.Changed
        };

        return result;
    }

    public async Task<ReturnListTokenTransactionDto> TokenTransactionsAsync(ListTokenTransactionRequestDto request, Guid userId)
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
        var isAuthorized = await _authorizationService.AuthorizeAsync(userId, "TokenTransactions");
        if (!isAuthorized)
        {
            throw new TechnicalException("DP-401", "User is not authorized to perform this operation");
        }

        // 4. Fetch TokenTransactions with pagination
        Common.PagedResult<TokenTransaction> pagedResult;
        try
        {
            pagedResult = await GetTokenTransactionsByUserIdPagedAsync(userId, request);
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error retrieving token transactions: {ex.Message}");
        }

        // 5. Map to DTOs
        var tokenTransactionDtos = pagedResult.Records.Select(tt => new TokenTransactionDto
        {
            Id = tt.Id,
            UserId = tt.UserId,
            Amount = tt.Amount,
            Type = tt.Type,
            RelatedTxId = tt.RelatedTxId,
            Created = tt.Created,
            Changed = tt.Changed
        }).ToList();

        // 6. Build response with metadata
        var result = new ReturnListTokenTransactionDto
        {
            Data = tokenTransactionDtos,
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

    public async Task<List<DataTransactionDto>> RecentActivityAsync(Guid userId)
    {
        // 1. Validate userId
        if (userId == Guid.Empty)
        {
            throw new BusinessException("DP-422", "UserId is required");
        }

        // 2. Authorization Check
        var isAuthorized = await _authorizationService.AuthorizeAsync(userId, "RecentActivity");
        if (!isAuthorized)
        {
            throw new TechnicalException("DP-401", "User is not authorized to perform this operation");
        }

        // 3. Fetch top 20 recent DataTransactions where user is buyer or seller
        List<DataTransactionWithDatasetResult> transactions;
        try
        {
            transactions = await GetRecentActivityAsync(userId, 20);
        }
        catch (Exception ex)
        {
            throw new TechnicalException("DP-500", $"Error retrieving recent activity: {ex.Message}");
        }

        // 4. Map to DTOs
        var transactionDtos = transactions.Select(t => new DataTransactionDto
        {
            Id = t.Id,
            BuyerId = t.BuyerId,
            SellerId = t.SellerId,
            DatasetId = t.DatasetId,
            DatasetName = t.DatasetName,
            DatasetType = t.DatasetType,
            Amount = t.Amount,
            Status = t.Status,
            BlockchainTx = t.BlockchainTx,
            Created = t.Created,
            Changed = t.Changed,
            BuyerUsername = t.BuyerUsername,
            SellerUsername = t.SellerUsername
        }).ToList();

        return transactionDtos;
    }

    // Private repository methods

    // Helper class for Dapper mapping with JOIN
    private class DataTransactionWithDatasetResult
    {
        public Guid Id { get; set; }
        public Guid BuyerId { get; set; }
        public Guid SellerId { get; set; }
        public Guid DatasetId { get; set; }
        public decimal Amount { get; set; }
        public string Status { get; set; } = string.Empty;
        public string? BlockchainTx { get; set; }
        public DateTime Created { get; set; }
        public DateTime? Changed { get; set; }
        public string? DatasetName { get; set; }
        public string? DatasetType { get; set; }
        public string? BuyerUsername { get; set; }
        public string? SellerUsername { get; set; }
    }

    private async Task<Common.PagedResult<DataTransactionWithDatasetResult>> GetByUserIdWithDatasetPagedAsync(Guid userId, ListDataTransactionRequestDto request)
    {
        using var connection = new NpgsqlConnection(_connectionString);

        // Build WHERE clause
        var whereConditions = new List<string> { "(dt.\"BuyerId\" = @UserId OR dt.\"SellerId\" = @UserId)" };
        var parameters = new DynamicParameters();
        parameters.Add("UserId", userId);

        if (!string.IsNullOrWhiteSpace(request.Status))
        {
            whereConditions.Add("dt.\"Status\" ILIKE @Status");
            parameters.Add("Status", $"%{request.Status}%");
        }

        if (request.DatasetId.HasValue)
        {
            whereConditions.Add("dt.\"DatasetId\" = @DatasetId");
            parameters.Add("DatasetId", request.DatasetId.Value);
        }

        if (!string.IsNullOrWhiteSpace(request.SearchTerm))
        {
            whereConditions.Add("(d.\"Name\" ILIKE @SearchTerm OR dtype.\"Name\" ILIKE @SearchTerm)");
            parameters.Add("SearchTerm", $"%{request.SearchTerm}%");
        }

        var whereClause = string.Join(" AND ", whereConditions);

        // Build ORDER BY clause
        var sortField = !string.IsNullOrWhiteSpace(request.SortField) ? MapSortFieldToColumn(request.SortField) : "Created";
        var sortOrder = !string.IsNullOrWhiteSpace(request.SortOrder) && request.SortOrder.ToUpper() == "ASC" ? "ASC" : "DESC";
        var orderByClause = $"dt.\"{sortField}\" {sortOrder}";

        // Count total records
        var countSql = $@"
            SELECT COUNT(*) FROM ""DataTransactions"" dt
            LEFT JOIN ""Datasets"" d ON dt.""DatasetId"" = d.""Id""
            LEFT JOIN ""DatasetTypes"" dtype ON d.""DatasetTypeId"" = dtype.""Id""
            WHERE {whereClause}";
        var totalRecords = await connection.ExecuteScalarAsync<int>(countSql, parameters);

        // Fetch paginated records
        parameters.Add("PageLimit", request.PageLimit);
        parameters.Add("PageOffset", request.PageOffset);

        var sql = $@"
            SELECT dt.""Id"", dt.""BuyerId"", dt.""SellerId"", dt.""DatasetId"", dt.""Amount"",
                   dt.""Status"", dt.""BlockchainTx"", dt.""Created"", dt.""Changed"",
                   d.""Name"" as DatasetName,
                   dtype.""Name"" as DatasetType,
                   buyer.""Username"" as BuyerUsername,
                   seller.""Username"" as SellerUsername
            FROM ""DataTransactions"" dt
            LEFT JOIN ""Datasets"" d ON dt.""DatasetId"" = d.""Id""
            LEFT JOIN ""DatasetTypes"" dtype ON d.""DatasetTypeId"" = dtype.""Id""
            LEFT JOIN ""Users"" buyer ON dt.""BuyerId"" = buyer.""Id""
            LEFT JOIN ""Users"" seller ON dt.""SellerId"" = seller.""Id""
            WHERE {whereClause}
            ORDER BY {orderByClause}
            LIMIT @PageLimit OFFSET @PageOffset";

        var results = await connection.QueryAsync<DataTransactionWithDatasetResult>(sql, parameters);

        return new Common.PagedResult<DataTransactionWithDatasetResult>
        {
            Records = results.ToList(),
            TotalRecords = totalRecords
        };
    }

    private async Task<List<DataTransactionWithDatasetResult>> GetRecentActivityAsync(Guid userId, int limit)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = @"
            SELECT dt.""Id"", dt.""BuyerId"", dt.""SellerId"", dt.""DatasetId"", dt.""Amount"",
                   dt.""Status"", dt.""BlockchainTx"", dt.""Created"", dt.""Changed"",
                   d.""Name"" as DatasetName,
                   dtype.""Name"" as DatasetType,
                   buyer.""Username"" as BuyerUsername,
                   seller.""Username"" as SellerUsername
            FROM ""DataTransactions"" dt
            LEFT JOIN ""Datasets"" d ON dt.""DatasetId"" = d.""Id""
            LEFT JOIN ""DatasetTypes"" dtype ON d.""DatasetTypeId"" = dtype.""Id""
            LEFT JOIN ""Users"" buyer ON dt.""BuyerId"" = buyer.""Id""
            LEFT JOIN ""Users"" seller ON dt.""SellerId"" = seller.""Id""
            WHERE dt.""BuyerId"" = @UserId OR dt.""SellerId"" = @UserId
            ORDER BY dt.""Created"" DESC
            LIMIT @Limit";
        var results = await connection.QueryAsync<DataTransactionWithDatasetResult>(sql, new { UserId = userId, Limit = limit });
        return results.ToList();
    }

    private async Task<List<DataTransactionWithDatasetResult>> GetByUserIdWithDatasetAsync(Guid userId)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = @"
            SELECT dt.""Id"", dt.""BuyerId"", dt.""SellerId"", dt.""DatasetId"", dt.""Amount"",
                   dt.""Status"", dt.""BlockchainTx"", dt.""Created"", dt.""Changed"",
                   d.""Name"" as DatasetName,
                   dtype.""Name"" as DatasetType,
                   buyer.""Username"" as BuyerUsername,
                   seller.""Username"" as SellerUsername
            FROM ""DataTransactions"" dt
            LEFT JOIN ""Datasets"" d ON dt.""DatasetId"" = d.""Id""
            LEFT JOIN ""DatasetTypes"" dtype ON d.""DatasetTypeId"" = dtype.""Id""
            LEFT JOIN ""Users"" buyer ON dt.""BuyerId"" = buyer.""Id""
            LEFT JOIN ""Users"" seller ON dt.""SellerId"" = seller.""Id""
            WHERE dt.""BuyerId"" = @UserId OR dt.""SellerId"" = @UserId
            ORDER BY dt.""Created"" DESC";
        var results = await connection.QueryAsync<DataTransactionWithDatasetResult>(sql, new { UserId = userId });
        return results.ToList();
    }

    private async Task<List<DataTransaction>> GetByUserIdAsync(Guid userId)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = @"
            SELECT * FROM ""DataTransactions""
            WHERE ""BuyerId"" = @UserId OR ""SellerId"" = @UserId
            ORDER BY ""Created"" DESC";
        var transactions = await connection.QueryAsync<DataTransaction>(sql, new { UserId = userId });
        return transactions.ToList();
    }

    private async Task<DataTransaction?> GetByIdAsync(Guid id)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = "SELECT * FROM \"DataTransactions\" WHERE \"Id\" = @Id";
        return await connection.QueryFirstOrDefaultAsync<DataTransaction>(sql, new { Id = id });
    }

    private async Task InsertTransactionAsync(DataTransaction transaction)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = @"
            INSERT INTO ""DataTransactions""
            (""Id"", ""BuyerId"", ""SellerId"", ""DatasetId"", ""Amount"", ""Status"", ""BlockchainTx"", ""Created"", ""Changed"")
            VALUES
            (@Id, @BuyerId, @SellerId, @DatasetId, @Amount, @Status, @BlockchainTx, @Created, @Changed)";
        await connection.ExecuteAsync(sql, transaction);
    }

    private async Task UpdateTransactionAsync(DataTransaction transaction)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = @"
            UPDATE ""DataTransactions""
            SET ""BuyerId"" = @BuyerId,
                ""SellerId"" = @SellerId,
                ""DatasetId"" = @DatasetId,
                ""Amount"" = @Amount,
                ""Status"" = @Status,
                ""BlockchainTx"" = @BlockchainTx,
                ""Changed"" = @Changed
            WHERE ""Id"" = @Id";
        await connection.ExecuteAsync(sql, transaction);
    }

    private async Task<Common.PagedResult<TokenTransaction>> GetTokenTransactionsByUserIdPagedAsync(Guid userId, ListTokenTransactionRequestDto request)
    {
        using var connection = new NpgsqlConnection(_connectionString);

        // Build WHERE clause
        var whereConditions = new List<string> { "\"UserId\" = @UserId" };
        var parameters = new DynamicParameters();
        parameters.Add("UserId", userId);

        if (!string.IsNullOrWhiteSpace(request.TransactionType))
        {
            whereConditions.Add("\"Type\" ILIKE @TransactionType");
            parameters.Add("TransactionType", $"%{request.TransactionType}%");
        }

        if (!string.IsNullOrWhiteSpace(request.SearchTerm))
        {
            whereConditions.Add("\"Type\" ILIKE @SearchTerm");
            parameters.Add("SearchTerm", $"%{request.SearchTerm}%");
        }

        var whereClause = string.Join(" AND ", whereConditions);

        // Build ORDER BY clause
        var sortField = !string.IsNullOrWhiteSpace(request.SortField) ? MapTokenSortFieldToColumn(request.SortField) : "Created";
        var sortOrder = !string.IsNullOrWhiteSpace(request.SortOrder) && request.SortOrder.ToUpper() == "ASC" ? "ASC" : "DESC";
        var orderByClause = $"\"{sortField}\" {sortOrder}";

        // Count total records
        var countSql = $@"SELECT COUNT(*) FROM ""TokenTransactions"" WHERE {whereClause}";
        var totalRecords = await connection.ExecuteScalarAsync<int>(countSql, parameters);

        // Fetch paginated records
        parameters.Add("PageLimit", request.PageLimit);
        parameters.Add("PageOffset", request.PageOffset);

        var sql = $@"
            SELECT * FROM ""TokenTransactions""
            WHERE {whereClause}
            ORDER BY {orderByClause}
            LIMIT @PageLimit OFFSET @PageOffset";

        var tokenTransactions = await connection.QueryAsync<TokenTransaction>(sql, parameters);

        return new Common.PagedResult<TokenTransaction>
        {
            Records = tokenTransactions.ToList(),
            TotalRecords = totalRecords
        };
    }

    private async Task<List<TokenTransaction>> GetTokenTransactionsByUserIdAsync(Guid userId)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = @"
            SELECT * FROM ""TokenTransactions""
            WHERE ""UserId"" = @UserId
            ORDER BY ""Created"" DESC";
        var tokenTransactions = await connection.QueryAsync<TokenTransaction>(sql, new { UserId = userId });
        return tokenTransactions.ToList();
    }

    // Helper methods

    private static string MapSortFieldToColumn(string sortField)
    {
        // Map camelCase field names from frontend to PascalCase column names
        return sortField switch
        {
            "createdAt" => "Created",
            "changedAt" => "Changed",
            "buyerId" => "BuyerId",
            "sellerId" => "SellerId",
            "datasetId" => "DatasetId",
            "amount" => "Amount",
            "status" => "Status",
            "blockchainTx" => "BlockchainTx",
            _ => "Created" // Default to Created if unknown field
        };
    }

    private static string MapTokenSortFieldToColumn(string sortField)
    {
        // Map camelCase field names from frontend to PascalCase column names for TokenTransactions
        return sortField switch
        {
            "createdAt" => "Created",
            "changedAt" => "Changed",
            "userId" => "UserId",
            "amount" => "Amount",
            "type" => "Type",
            "relatedTxId" => "RelatedTxId",
            _ => "Created" // Default to Created if unknown field
        };
    }

    // Validation helper methods

    private async Task<bool> DatasetExistsAsync(Guid datasetId)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = "SELECT COUNT(1) FROM \"Datasets\" WHERE \"Id\" = @Id";
        var count = await connection.ExecuteScalarAsync<int>(sql, new { Id = datasetId });
        return count > 0;
    }

    private async Task<bool> UserExistsAsync(Guid userId)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = "SELECT COUNT(1) FROM \"Users\" WHERE \"Id\" = @Id";
        var count = await connection.ExecuteScalarAsync<int>(sql, new { Id = userId });
        return count > 0;
    }

    private async Task<DataTransaction?> GetByBlockchainTxAsync(string blockchainTx)
    {
        using var connection = new NpgsqlConnection(_connectionString);
        var sql = "SELECT * FROM \"DataTransactions\" WHERE \"BlockchainTx\" = @BlockchainTx";
        return await connection.QueryFirstOrDefaultAsync<DataTransaction>(sql, new { BlockchainTx = blockchainTx });
    }
}
