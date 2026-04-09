namespace Redatium.Api.DTOs.DataSharingRequest;

public class BulkRequestResultDto
{
    public List<DataSharingRequestDto> Successful { get; set; } = new();
    public List<FailedRequestDto> Failed { get; set; } = new();
}

public class FailedRequestDto
{
    public CreateDataSharingRequestDto Request { get; set; } = null!;
    public string ErrorCode { get; set; } = string.Empty;
    public string ErrorMessage { get; set; } = string.Empty;
}
