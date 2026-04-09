namespace Redatium.Api.Interfaces;

/// <summary>
/// Service for retrieving the current authenticated user
/// </summary>
public interface ICurrentUserService
{
    /// <summary>
    /// Gets the current user's ID
    /// TODO: Will extract from JWT token once authentication is implemented
    /// </summary>
    /// <returns>The current user's ID</returns>
    Guid GetCurrentUserId();
}
