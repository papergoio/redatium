namespace Redatium.Api.Common;

public class Response<T>
{
    public T? Payload { get; set; }
    public ResponseException? Exception { get; set; }
}
