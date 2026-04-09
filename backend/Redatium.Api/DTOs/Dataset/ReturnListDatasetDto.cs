using Redatium.Api.DTOs.DataSource;

namespace Redatium.Api.DTOs.Dataset;

public class ReturnListDatasetDto
{
    public List<DatasetDto> Data { get; set; } = new();
    public MetadataDto Metadata { get; set; } = new();
}
