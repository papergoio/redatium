namespace Redatium.Api.DTOs.DataSharingRequest;

public class CreateBulkDataSharingRequestDto
{
    public List<CreateDataSharingRequestDto> Requests { get; set; } = new();
}
