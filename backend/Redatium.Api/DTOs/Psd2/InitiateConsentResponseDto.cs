namespace Redatium.Api.DTOs.Psd2;

/// <summary>
/// Response sent to mobile app when initiating consent
/// Contains the consent ID and the authorization URL for user authentication
/// </summary>
public class InitiateConsentResponseDto
{
    /// <summary>
    /// Unique identifier for the consent
    /// </summary>
    public string ConsentId { get; set; } = string.Empty;

    /// <summary>
    /// NBG authorization URL where user will authenticate and authorize consent
    /// Mobile app should open this URL in a webview
    /// </summary>
    public string AuthorizationUrl { get; set; } = string.Empty;
}
