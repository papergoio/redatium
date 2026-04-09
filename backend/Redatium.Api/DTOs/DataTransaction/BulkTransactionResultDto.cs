namespace Redatium.Api.DTOs.DataTransaction;

public class BulkTransactionResultDto
{
    public List<DataTransactionDto> Successful { get; set; } = new();
    public List<FailedTransactionDto> Failed { get; set; } = new();
}

public class FailedTransactionDto
{
    public CreateDataTransactionDto Transaction { get; set; } = null!;
    public string ErrorCode { get; set; } = string.Empty;
    public string ErrorMessage { get; set; } = string.Empty;
}
