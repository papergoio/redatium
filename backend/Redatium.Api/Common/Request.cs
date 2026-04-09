namespace Redatium.Api.Common;

public class Request<T>
{
    public RequestHeader Header { get; set; } = new RequestHeader();
    public T? Payload { get; set; }
}
