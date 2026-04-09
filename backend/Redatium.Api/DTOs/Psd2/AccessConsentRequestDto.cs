namespace Redatium.Api.DTOs.Psd2;

public class AccessConsentRequestDto
{
    public AccessDto Access { get; set; } = new();
    public bool RecurringIndicator { get; set; }
    public string ValidUntil { get; set; } = string.Empty;
    public int FrequencyPerDay { get; set; }
    public bool CombinedServiceIndicator { get; set; }
}

public class AccessDto
{
    public object? Accounts { get; set; }
    public object? Balances { get; set; }
    public object? Transactions { get; set; }
    public string? AvailableAccounts { get; set; }
}
