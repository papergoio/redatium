using Redatium.Api.DTOs.DataSource;

namespace Redatium.Api.DTOs.Monetization;

public class ReturnListTokenTransactionDto
{
    public List<TokenTransactionDto> Data { get; set; } = new();
    public MetadataDto Metadata { get; set; } = new();
}
