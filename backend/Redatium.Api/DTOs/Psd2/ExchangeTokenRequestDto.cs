namespace Redatium.Api.DTOs.Psd2;

/// <summary>
/// Request DTO for exchanging authorization code for access token
/// </summary>
public class ExchangeTokenRequestDto
{
    /// <summary>
    /// Authorization code received from NBG callback after user authentication
    /// </summary>
    public string Code { get; set; } = string.Empty;
}
