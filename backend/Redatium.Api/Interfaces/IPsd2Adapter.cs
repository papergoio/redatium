using Redatium.Api.DTOs.Psd2;

namespace Redatium.Api.Interfaces;

public interface IPsd2Adapter
{
    /// <summary>
    /// Initiates a consent request with NBG PSD2 provider
    /// This is the first step in the OAuth2 flow
    /// </summary>
    /// <param name="expirationDate">Optional expiration date for the consent (default: 90 days)</param>
    /// <returns>Consent ID and authorization URL for user to authenticate</returns>
    Task<InitiateConsentResponseDto> InitiateConsentAsync(DateTime? expirationDate = null);

    /// <summary>
    /// Exchanges authorization code for access token
    /// This is called after user completes authentication and authorization at NBG
    /// </summary>
    /// <param name="code">Authorization code received from NBG callback</param>
    /// <returns>Access token response with token and expiration</returns>
    Task<TokenResponseDto> ExchangeCodeForTokenAsync(string code);
}
