using Redatium.Api.DTOs.DataSource;

namespace Redatium.Api.DTOs.DataTransaction;

public class ReturnListDataTransactionDto
{
    public List<DataTransactionDto> Data { get; set; } = new();
    public MetadataDto Metadata { get; set; } = new();
}
