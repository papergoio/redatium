# Redatium Backend API

ASP.NET Core 8.0 Web API for the SOLIDUS blockchain-based data marketplace platform.

## Overview

This backend API provides the core services for the SOLIDUS platform, enabling users to manage their personal data, connect data sources, create datasets, and participate in data transactions with full regulatory compliance (GDPR, PSD2).

## Technology Stack

- **Framework**: ASP.NET Core 8.0
- **Language**: C# with .NET 8.0
- **Database**: PostgreSQL 16
- **ORM**: Dapper (lightweight, high-performance)
- **Authentication**: JWT Bearer tokens
- **API Documentation**: Swagger/OpenAPI
- **Logging**: NLog

## Prerequisites

- [.NET 8.0 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- [Docker Desktop](https://www.docker.com/products/docker-desktop) (for PostgreSQL)
- [PostgreSQL 16](https://www.postgresql.org/download/) (or use Docker)

## Quick Start

### 1. Start PostgreSQL Database

```bash
# From the backend directory
docker-compose up -d
```

This starts PostgreSQL with:
- Database: SOLIDUS
- User: postgres
- Password: postgres
- Port: 5432

### 2. Initialize Database

```bash
# Recreate all tables (WARNING: Deletes all data)
psql -U postgres -h localhost -d SOLIDUS -f Redatium.Api/Database/recreate_database.sql

# Seed initial data
psql -U postgres -h localhost -d SOLIDUS -f Redatium.Api/Database/seed_database.sql
```

### 3. Run the API

```bash
cd Redatium.Api
dotnet restore
dotnet build
dotnet run
```

Access the API at:
- HTTPS: `https://localhost:5001`
- HTTP: `http://localhost:5000`
- Swagger UI: `https://localhost:5001/swagger`

## Development Commands

### Build and Run

```bash
# Build the project
dotnet build Redatium.Api/Redatium.Api.csproj

# Run with hot reload
cd Redatium.Api
dotnet watch run

# Build for production
dotnet publish -c Release -o ./publish
```

### Database Operations

```bash
# Connect to database
psql -U postgres -h localhost -d SOLIDUS

# Recreate database schema
psql -U postgres -h localhost -d SOLIDUS -f Redatium.Api/Database/recreate_database.sql

# Add new tables (incremental)
psql -U postgres -h localhost -d SOLIDUS -f Redatium.Api/Database/add_new_tables.sql

# Seed data
psql -U postgres -h localhost -d SOLIDUS -f Redatium.Api/Database/seed_database.sql

# Stop database container
docker-compose down

# Stop and remove all data
docker-compose down -v
```

## Project Structure

```
backend/
├── Redatium.Api/
│   ├── Controllers/            # REST API endpoints
│   │   ├── UserController.cs
│   │   ├── DataSourceController.cs
│   │   ├── DatasetController.cs
│   │   └── ...
│   ├── Services/               # Business logic implementation
│   │   ├── UserService.cs
│   │   ├── DataSourceService.cs
│   │   ├── Adapters/          # Data source adapters (PSD2, Sensor)
│   │   └── ...
│   ├── Interfaces/             # Service contracts
│   ├── Entities/               # Database entity models
│   ├── DTOs/                   # Data Transfer Objects
│   ├── Common/                 # Shared utilities
│   │   ├── SafeExecutor.cs    # Error handling wrapper
│   │   ├── Response.cs        # Standard response wrapper
│   │   └── Exceptions/        # Custom exception types
│   ├── Database/               # Database scripts
│   │   ├── Scripts/           # Numbered table creation scripts
│   │   ├── Seeds/             # Seed data
│   │   ├── recreate_database.sql
│   │   ├── add_new_tables.sql
│   │   └── seed_database.sql
│   ├── Program.cs              # Application entry point
│   ├── appsettings.json        # Production configuration
│   └── appsettings.Development.json  # Development configuration
└── docker-compose.yml          # PostgreSQL container config
```

## Architecture

### Layered Architecture

The application follows a clean, layered architecture:

1. **Controllers**: Handle HTTP requests/responses, input validation
2. **Services**: Contain business logic and orchestrate operations
3. **Interfaces**: Define service contracts for dependency injection
4. **Entities**: Database models representing domain objects
5. **DTOs**: Data Transfer Objects for API communication
6. **Common**: Shared utilities and cross-cutting concerns

### Key Patterns

**Safe Execution Pattern**: All service methods return `Response<T>` wrapped by `SafeExecutor.ExecuteAsync()` for consistent error handling.

```csharp
public async Task<Response<UserDto>> GetUser(int userId)
{
    return await SafeExecutor.ExecuteAsync(async () =>
    {
        // Business logic here
        return userDto;
    });
}
```

**Dependency Injection**: All services are registered in `Program.cs` and injected via interfaces.

**Adapter Pattern**: Data source integrations use `IDataSourceAdapterFactory` to provide different adapters (PSD2, Sensor) based on source type.

## API Endpoints

Access interactive documentation via Swagger UI at `https://localhost:5001/swagger`

### Core Endpoints

- **User Management**: `/api/user`
  - Register, login, profile management

- **Data Sources**: `/api/datasource`
  - Connect PSD2 banks, sensors, and other data sources

- **Datasets**: `/api/dataset`
  - Create, enrich, and manage user datasets

- **Data Transactions**: `/api/datatransaction`
  - Buy and sell data with blockchain integration

- **Consents**: `/api/consent`
  - Manage immutable user consent records

- **Audit Logs**: `/api/auditlog`
  - Access compliance and audit trails

- **Notifications**: `/api/notification`
  - User notification management

For detailed specifications, see the Swagger UI at `/swagger` when running the API.

## Authentication

The API uses JWT Bearer token authentication:

1. **Register**: `POST /api/user/register`
2. **Login**: `POST /api/user/login` - Returns JWT token
3. **Authenticate**: Include token in request header:
   ```
   Authorization: Bearer {your-jwt-token}
   ```

JWT configuration is in `appsettings.json` under `JwtSettings`.

## Configuration

### appsettings.json

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Host=localhost;Port=5432;Database=SOLIDUS;Username=postgres;Password=postgres"
  },
  "JwtSettings": {
    "SecretKey": "YourSecretKeyHere",
    "Issuer": "SolidusApi",
    "Audience": "SolidusClient",
    "ExpirationInMinutes": 60
  },
  "Cors": {
    "AllowedOrigins": ["http://localhost:3000"],
    "AllowCredentials": true
  }
}
```

## Database Schema

### Main Entity Groups

- **Users & Authentication**: Users, Roles, UserRoles, UserWallets
- **Data Management**: DataSources, Datasets, DatasetFields
- **Transactions**: DataTransactions, TokenTransactions, DataSharingRequests
- **Compliance**: Consents, AuditLogs, Notifications
- **Preferences**: Profiles, PrivacyPreferences, InterfacePreferences, MonetizationSettings

### Database Scripts

Database migrations are managed through numbered SQL scripts in `Redatium.Api/Database/Scripts/`:

- `01_Users.sql` - User tables
- `02_Roles.sql` - Role management
- `03_UserRoles.sql` - User-role mapping
- ... (continues sequentially)

The `recreate_database.sql` script drops all tables and recreates them by executing scripts in order.

## Development Workflow

### Adding a New Service

1. Create interface in `Interfaces/I{ServiceName}.cs`
2. Implement service in `Services/{ServiceName}.cs`
3. Register in `Program.cs`:
   ```csharp
   builder.Services.AddScoped<IServiceName, ServiceName>();
   ```
4. Create controller in `Controllers/{ServiceName}Controller.cs`
5. Add entity model in `Entities/{EntityName}.cs`
6. Create DTOs in `DTOs/{ServiceName}/`

### Error Handling

Use `SafeExecutor` for all service methods:

```csharp
return await SafeExecutor.ExecuteAsync(async () =>
{
    // Throw BusinessException for validation errors
    if (invalidCondition)
        throw new BusinessException("ERROR_CODE", "Error message");

    // Throw TechnicalException for infrastructure errors
    if (technicalIssue)
        throw new TechnicalException("ERROR_CODE", "Technical error");

    return result;
});
```

### Adding Database Tables

1. Create new SQL script in `Database/Scripts/{NextNumber}_{TableName}.sql`
2. Add reference in `recreate_database.sql`
3. Run migration: `psql -U postgres -h localhost -d SOLIDUS -f Redatium.Api/Database/recreate_database.sql`

## Testing

```bash
# Run all tests (when test project exists)
dotnet test

# Run with coverage
dotnet test /p:CollectCoverage=true
```

## Troubleshooting

### Database Connection Issues

```bash
# Check if PostgreSQL is running
docker ps

# View logs
docker logs redatium-postgres

# Restart container
docker-compose restart
```

### Port Already in Use

```bash
# Change port in launchSettings.json or use different port
dotnet run --urls "https://localhost:5002;http://localhost:5003"
```

## Documentation

Requirements documentation is available in `../documents/`:

- `SOLIDUS.SystemDescription.md` - High-level system overview
- `SOLIDUS.BusinessRequirements.md` - Business requirements
- `SOLIDUS.FunctionalRequirements.md` - Functional requirements
- `SOLIDUS.UserStories.md` - User stories

## License

MIT

## Support

For questions or issues, consult the technical documentation in `/documents` or contact the development team.