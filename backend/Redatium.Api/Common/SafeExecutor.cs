using Redatium.Api.Common.Exceptions;

namespace Redatium.Api.Common;

public static class SafeExecutor
{
    public static async Task<Response<T>> ExecuteAsync<T>(Func<Task<T>> action)
    {
        var response = new Response<T>();

        try
        {
            response.Payload = await action();
            response.Exception = null;
        }
        catch (BusinessException ex)
        {
            response.Payload = default;
            response.Exception = new ResponseException
            {
                Id = Guid.NewGuid(),
                Code = ex.Code,
                Description = ex.Description,
                Category = "Business"
            };
        }
        catch (TechnicalException ex)
        {
            response.Payload = default;
            response.Exception = new ResponseException
            {
                Id = Guid.NewGuid(),
                Code = ex.Code,
                Description = ex.Description,
                Category = "Technical"
            };
        }
        catch (Exception)
        {
            response.Payload = default;
            response.Exception = new ResponseException
            {
                Id = Guid.NewGuid(),
                Code = "1001",
                Description = "A technical exception has occurred, please contact your system administrator",
                Category = "Technical"
            };
        }

        return response;
    }
}
