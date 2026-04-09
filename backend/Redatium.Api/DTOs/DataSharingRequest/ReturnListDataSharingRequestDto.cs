using Redatium.Api.DTOs.DataSource;

namespace Redatium.Api.DTOs.DataSharingRequest;

public class ReturnListDataSharingRequestDto
{
    public List<DataSharingRequestDto> Data { get; set; } = new List<DataSharingRequestDto>();
    public MetadataDto Metadata { get; set; } = new MetadataDto();
}
