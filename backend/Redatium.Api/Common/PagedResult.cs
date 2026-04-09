namespace Redatium.Api.Common;

public class PagedResult<T>
{
    public List<T> Records { get; set; } = new List<T>();
    public int TotalRecords { get; set; }
}
