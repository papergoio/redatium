# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

SOLIDUS (Redatium) is a blockchain-based data marketplace platform that empowers individuals to control, manage, and monetize their personal data securely and transparently. The platform connects data owners with data consumers while ensuring regulatory compliance (GDPR, PSD2) and fair compensation.

The system combines:

- **Backend API**: ASP.NET Core 8.0 Web API (C#)
- **Mobile Wallet**: User-facing mobile application for data management
- **Blockchain Layer**: Ethereum-based smart contracts for consent management and transactions
- **PostgreSQL Database**: Relational data storage

## Architecture

### High-Level Structure

The backend follows a layered architecture pattern:

1. **Controllers** (`Controllers/`): REST API endpoints handling HTTP requests
2. **Services** (`Services/`): Business logic implementation with interface-based design
3. **Interfaces** (`Interfaces/`): Service contracts defining system capabilities
4. **Entities** (`Entities/`): Database entity models representing domain objects
5. **DTOs** (`DTOs/`): Data Transfer Objects for API request/response payloads
6. **Common** (`Common/`): Shared utilities, exceptions, and response wrappers

### Key Architectural Patterns

**Dependency Injection**: All services are registered as scoped dependencies in `Program.cs`. Services depend on interfaces rather than concrete implementations.

**Safe Execution Pattern**: All service methods should return `Response<T>` objects wrapped by `SafeExecutor.ExecuteAsync()`. This pattern provides consistent error handling across the application, categorizing exceptions into:

- `BusinessException`: Validation and business rule violations
- `TechnicalException`: Infrastructure and technical failures
- Generic exceptions: Unexpected errors with fallback handling

**Adapter Pattern**: Data source integrations use the Factory pattern (`IDataSourceAdapterFactory`) to provide different adapters (PSD2Adapter, SensorAdapter) based on data source type.

**Request/Response Pattern**: All API operations use a standard `Request<T>` and `Response<T>` structure with `RequestHeader` for metadata and `ResponseException` for error details.

## Development Commands

### Building and Running

```bash
# Build the project (from this directory)
dotnet build

# Run the API (development mode)
dotnet run

# Run with hot reload
dotnet watch run

# Build for release
dotnet build -c Release
```

### Database Operations

```bash
# Start PostgreSQL via Docker Compose (from backend directory)
cd ..
docker-compose up -d
cd Redatium.Api

# Recreate database (WARNING: deletes all data)
psql -U postgres -h localhost -d SOLIDUS -f Database/recreate_database.sql

# Run seed data
psql -U postgres -h localhost -d SOLIDUS -f Database/seed_database.sql

# Add new tables (incremental changes)
psql -U postgres -h localhost -d SOLIDUS -f Database/add_new_tables.sql

# Stop database container
cd .. && docker-compose down && cd Redatium.Api
```

The database uses a migration approach via numbered SQL scripts in `Database/Scripts/`:

- Scripts are numbered (01_Users.sql, 02_Roles.sql, etc.)
- `recreate_database.sql` drops all tables and executes scripts in order
- New tables should be added via `add_new_tables.sql` or new numbered scripts

### Testing and Validation

```bash
# Run all tests (when test project exists)
dotnet test

# Check for compilation errors
dotnet build --no-incremental
```

## Service Implementation Guidelines

### Creating a New Service

1. Define the interface in `Interfaces/I{ServiceName}.cs`
2. Implement the service in `Services/{ServiceName}.cs`
3. Register in `Program.cs` using `builder.Services.AddScoped<IServiceName, ServiceName>()`
4. Create corresponding controller in `Controllers/{ServiceName}Controller.cs`
5. Add entity model in `Entities/{EntityName}.cs`
6. Create DTOs in `DTOs/{ServiceName}/`

### Standard Service Method Pattern

```csharp
public async Task<Response<ResultDto>> MethodName(RequestDto request)
{
    return await SafeExecutor.ExecuteAsync(async () =>
    {
        // Validation
        if (string.IsNullOrEmpty(request.Field))
        {
            throw new BusinessException("FIELD_REQUIRED", "Field is required");
        }

        // Business logic
        var result = await PerformOperation();

        // Return DTO
        return new ResultDto { /* ... */ };
    });
}
```

## Database Architecture

**Connection Management**: Database connections are established per-request using connection strings from `appsettings.json`. The system supports both SQL Server and PostgreSQL (currently using PostgreSQL).

**Data Access**: Uses Dapper for lightweight ORM functionality. Queries are written in raw SQL for performance and control.

**Schema Structure**: The database is organized around core entities:

- **Users & Authentication**: Users, Roles, UserRoles, UserWallets
- **Data Management**: DataSources, Datasets, DatasetFields
- **Transactions**: DataTransactions, TokenTransactions, DataSharingRequests
- **Compliance**: Consents, AuditLogs, Notifications
- **Preferences**: Profiles, PrivacyPreferences, InterfacePreferences, MonetizationSettings

## Authentication & Authorization

The API uses JWT Bearer token authentication:

- Tokens are generated by `TokenService`
- Configuration in `appsettings.json` under `JwtSettings`
- Protected endpoints require `[Authorize]` attribute
- Token includes user claims for role-based authorization
- `AuthorizationService` handles permission checks

## Key Services

- **UserService**: User registration, authentication, profile management
- **DataSourceService**: Connect and manage external data sources (PSD2, sensors)
- **DatasetService**: Create, enrich, and manage user datasets
- **DataTransactionService**: Handle data sales and purchase transactions
- **ConsentService**: Manage user consent (bound to transactions, immutable)
- **AuditLogService**: Record all system actions for compliance
- **BlockchainService**: Interface with blockchain layer for smart contracts
- **NotificationService**: Send notifications to users
- **TokenService**: JWT token generation and validation

## Documentation

Requirements documentation exists in `../../documents/`:

- `SOLIDUS.SystemDescription.md`: High-level system overview
- `SOLIDUS.BusinessRequirements.md`: Business requirements
- `SOLIDUS.FunctionalRequirements.md`: Functional requirements
- `SOLIDUS.UserStories.md`: User stories and acceptance criteria

## Configuration

Key configuration files:

- `appsettings.json`: Database connections, JWT settings, CORS policies
- `appsettings.Development.json`: Development-specific overrides
- `../docker-compose.yml`: PostgreSQL container configuration (in backend directory)

## Important Notes

- Consent is immutable once a data transaction is completed
- Raw user data is stored locally on devices, not encrypted at rest
- Only metadata and cryptographic hashes are stored on-chain
- All business operations must be logged to the AuditLogs table
- Error codes should be consistent across the application (defined in exception handling)
- API responses always use the `Response<T>` wrapper pattern
- Use Context7 to make sure you get the latest documentation and best practices when implementing code that depends on externals libraries and frameworks
