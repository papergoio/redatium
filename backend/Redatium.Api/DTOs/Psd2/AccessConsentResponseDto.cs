namespace Redatium.Api.DTOs.Psd2;

public class AccessConsentResponseDto
{
    public string ConsentId { get; set; } = string.Empty;
    public string ConsentStatus { get; set; } = string.Empty;
    public ConsentLinksDto _links { get; set; } = new();
}

public class ConsentLinksDto
{
    public LinkDto ScaRedirect { get; set; } = new();
    public LinkDto Self { get; set; } = new();
    public LinkDto Status { get; set; } = new();
}

public class LinkDto
{
    public string Href { get; set; } = string.Empty;
}
