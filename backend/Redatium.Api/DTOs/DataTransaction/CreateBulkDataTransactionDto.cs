namespace Redatium.Api.DTOs.DataTransaction;

public class CreateBulkDataTransactionDto
{
    public List<CreateDataTransactionDto> Transactions { get; set; } = new();
}
