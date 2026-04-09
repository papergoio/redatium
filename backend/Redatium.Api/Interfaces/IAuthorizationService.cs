namespace Redatium.Api.Interfaces;

public interface IAuthorizationService
{
    /// <summary>
    /// Checks if a user has permission to perform a specific operation
    /// </summary>
    /// <param name="userId">The user ID requesting the operation</param>
    /// <param name="operation">The operation being requested (e.g., "List", "Add", "Update", "Remove", "Details")</param>
    /// <returns>True if the user is authorized, false otherwise</returns>
    Task<bool> AuthorizeAsync(Guid userId, string operation);
}
