using System.Text;
using System.Text.Json;
using Redatium.Api.DTOs.Psd2;
using Redatium.Api.Interfaces;

namespace Redatium.Api.Adapters;

public class Psd2Adapter : IPsd2Adapter
{
    private readonly IConfiguration _configuration;
    private readonly ILogger<Psd2Adapter> _logger;
    private readonly IHttpClientFactory _httpClientFactory;

    private readonly string _clientId;
    private readonly string _clientSecret;
    private readonly string _tokenUrl;
    private readonly string _authorizationUrl;
    private readonly string _redirectUri;
    private readonly string _scopes;
    private readonly string _apiBaseUrl;
    private readonly string _sandboxId;

    public Psd2Adapter(
        IConfiguration configuration,
        ILogger<Psd2Adapter> logger,
        IHttpClientFactory httpClientFactory)
    {
        _configuration = configuration;
        _logger = logger;
        _httpClientFactory = httpClientFactory;

        var psd2Settings = _configuration.GetSection("Psd2Settings");
        _clientId = psd2Settings["ClientId"] ?? throw new InvalidOperationException("PSD2 ClientId not configured");
        _clientSecret = psd2Settings["ClientSecret"] ?? throw new InvalidOperationException("PSD2 ClientSecret not configured");
        _tokenUrl = psd2Settings["TokenUrl"] ?? throw new InvalidOperationException("PSD2 TokenUrl not configured");
        _authorizationUrl = psd2Settings["AuthorizationUrl"] ?? throw new InvalidOperationException("PSD2 AuthorizationUrl not configured");
        _redirectUri = psd2Settings["RedirectUri"] ?? throw new InvalidOperationException("PSD2 RedirectUri not configured");
        _scopes = psd2Settings["Scopes"] ?? "sandbox-bg-ob-accounts";
        _apiBaseUrl = psd2Settings["ApiBaseUrl"] ?? throw new InvalidOperationException("PSD2 ApiBaseUrl not configured");
        _sandboxId = psd2Settings["SandboxId"] ?? throw new InvalidOperationException("PSD2 SandboxId not configured");
    }

    /// <summary>
    /// Step 1: Initiates consent request
    /// Gets client credentials token, creates consent, returns consent ID and authorization URL
    /// </summary>
    public async Task<InitiateConsentResponseDto> InitiateConsentAsync(DateTime? expirationDate = null)
    {
        _logger.LogInformation("Initiating PSD2 consent request");

        try
        {
            // Step 1.1: Get client credentials access token
            var clientToken = await GetClientCredentialsTokenAsync();

            // Step 1.2: Create consent with NBG
            var consentResponse = await CreateConsentAsync(clientToken, expirationDate);

            // Step 1.3: Use the authorization URL provided by NBG in the response
            var authUrl = consentResponse._links?.ScaRedirect?.Href;

            if (string.IsNullOrEmpty(authUrl))
            {
                _logger.LogError("NBG did not return an authorization URL in the consent response");
                throw new InvalidOperationException("Authorization URL not found in consent response");
            }

            // Replace the {{redirect_uri}} placeholder with our actual redirect URI
            authUrl = authUrl.Replace("{{redirect_uri}}", Uri.EscapeDataString(_redirectUri));

            _logger.LogInformation("Successfully initiated consent. ConsentId: {ConsentId}, AuthUrl: {AuthUrl}",
                consentResponse.ConsentId, authUrl);

            return new InitiateConsentResponseDto
            {
                ConsentId = consentResponse.ConsentId,
                AuthorizationUrl = authUrl
            };
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error initiating PSD2 consent");
            throw;
        }
    }

    /// <summary>
    /// Step 2: Exchanges authorization code for access token
    /// Called after user completes authentication at NBG
    /// </summary>
    public async Task<TokenResponseDto> ExchangeCodeForTokenAsync(string code)
    {
        _logger.LogInformation("Exchanging authorization code for access token");

        var client = _httpClientFactory.CreateClient();

        // Prepare OAuth2 authorization code grant request
        // Note: scope should NOT be included in token exchange (only in authorization request)
        var requestContent = new FormUrlEncodedContent(new[]
        {
            new KeyValuePair<string, string>("grant_type", "authorization_code"),
            new KeyValuePair<string, string>("client_id", _clientId),
            new KeyValuePair<string, string>("client_secret", _clientSecret),
            new KeyValuePair<string, string>("code", code),
            new KeyValuePair<string, string>("redirect_uri", _redirectUri)
        });

        try
        {
            var response = await client.PostAsync(_tokenUrl, requestContent);
            var responseContent = await response.Content.ReadAsStringAsync();

            _logger.LogInformation("Token exchange response status: {Status}", response.StatusCode);
            _logger.LogInformation("Token exchange response body: {Response}", responseContent);

            if (!response.IsSuccessStatusCode)
            {
                _logger.LogError("Failed to exchange code for token. Status: {Status}, Response: {Response}",
                    response.StatusCode, responseContent);
                throw new HttpRequestException($"Token exchange failed: {response.StatusCode}");
            }

            var tokenResponse = JsonSerializer.Deserialize<TokenResponseDto>(responseContent, new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            });

            if (tokenResponse == null || string.IsNullOrEmpty(tokenResponse.AccessToken))
            {
                _logger.LogError("Failed to parse token response or access token is empty. Response: {Response}", responseContent);
                throw new InvalidOperationException("Failed to obtain access token");
            }

            _logger.LogInformation("Successfully obtained access token. Token Type: {TokenType}, Scope: {Scope}, Expires in: {ExpiresIn}s",
                tokenResponse.TokenType, tokenResponse.Scope, tokenResponse.ExpiresIn);

            return tokenResponse;
        }
        catch (HttpRequestException ex)
        {
            _logger.LogError(ex, "HTTP error while exchanging authorization code for token");
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unexpected error while exchanging authorization code for token");
            throw;
        }
    }

    /// <summary>
    /// Private helper: Gets client credentials access token for app-level authentication
    /// </summary>
    private async Task<string> GetClientCredentialsTokenAsync()
    {
        _logger.LogInformation("Requesting client credentials access token");

        var client = _httpClientFactory.CreateClient();

        var requestContent = new FormUrlEncodedContent(new[]
        {
            new KeyValuePair<string, string>("grant_type", "client_credentials"),
            new KeyValuePair<string, string>("client_id", _clientId),
            new KeyValuePair<string, string>("client_secret", _clientSecret),
            new KeyValuePair<string, string>("scope", _scopes)
        });

        try
        {
            var response = await client.PostAsync(_tokenUrl, requestContent);
            var responseContent = await response.Content.ReadAsStringAsync();

            if (!response.IsSuccessStatusCode)
            {
                _logger.LogError("Failed to get client credentials token. Status: {Status}, Response: {Response}",
                    response.StatusCode, responseContent);
                throw new HttpRequestException($"Client credentials token request failed: {response.StatusCode}");
            }

            var tokenResponse = JsonSerializer.Deserialize<TokenResponseDto>(responseContent, new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            });

            if (tokenResponse == null || string.IsNullOrEmpty(tokenResponse.AccessToken))
            {
                _logger.LogError("Failed to parse client credentials token response");
                throw new InvalidOperationException("Failed to obtain client credentials token");
            }

            _logger.LogInformation("Successfully obtained client credentials token");

            return tokenResponse.AccessToken;
        }
        catch (HttpRequestException ex)
        {
            _logger.LogError(ex, "HTTP error while requesting client credentials token");
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unexpected error while requesting client credentials token");
            throw;
        }
    }

    /// <summary>
    /// Private helper: Creates consent with NBG using client credentials token
    /// </summary>
    private async Task<AccessConsentResponseDto> CreateConsentAsync(string clientToken, DateTime? expirationDate)
    {
        _logger.LogInformation("Creating access consent with NBG");

        var client = _httpClientFactory.CreateClient();

        // Default expiration to 90 days from now if not provided
        var expiration = expirationDate ?? DateTime.UtcNow.AddDays(90);

        // Build consent request payload according to Berlin Group PSD2 spec
        var consentRequest = new AccessConsentRequestDto
        {
            Access = new AccessDto
            {
                Accounts = new List<object>(),
                Balances = new List<object>(),
                Transactions = new List<object>(),
                AvailableAccounts = "allAccounts"
            },
            RecurringIndicator = false,
            ValidUntil = expiration.ToString("yyyy-MM-dd"),
            FrequencyPerDay = 4,
            CombinedServiceIndicator = false
        };

        var jsonContent = JsonSerializer.Serialize(consentRequest, new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        });
        var content = new StringContent(jsonContent, Encoding.UTF8, "application/json");

        var request = new HttpRequestMessage(HttpMethod.Post, $"{_apiBaseUrl}/consents");
        request.Headers.Add("Authorization", $"Bearer {clientToken}");
        request.Headers.Add("Client-Id", _clientId);
        request.Headers.Add("Sandbox-Id", _sandboxId);
        request.Content = content;

        try
        {
            var response = await client.SendAsync(request);
            var responseContent = await response.Content.ReadAsStringAsync();

            if (!response.IsSuccessStatusCode)
            {
                _logger.LogError("Failed to create consent. Status: {Status}, Response: {Response}",
                    response.StatusCode, responseContent);
                throw new HttpRequestException($"Consent creation failed: {response.StatusCode}");
            }

            var consentResponse = JsonSerializer.Deserialize<AccessConsentResponseDto>(responseContent, new JsonSerializerOptions
            {
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            });

            if (consentResponse == null || string.IsNullOrEmpty(consentResponse.ConsentId))
            {
                _logger.LogError("Failed to parse consent response or consent ID is missing");
                throw new InvalidOperationException("Failed to create access consent");
            }

            _logger.LogInformation("Successfully created consent. ConsentId: {ConsentId}, Status: {Status}",
                consentResponse.ConsentId, consentResponse.ConsentStatus);

            return consentResponse;
        }
        catch (HttpRequestException ex)
        {
            _logger.LogError(ex, "HTTP error while creating consent");
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unexpected error while creating consent");
            throw;
        }
    }
}
