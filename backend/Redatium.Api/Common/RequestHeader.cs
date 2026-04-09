namespace Redatium.Api.Common;

public class RequestHeader
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid Application { get; set; } = new Guid("03FC0B90-DFAD-11EE-8D86-0800200C9A66");
    public string Bank { get; set; } = string.Empty;

    /// <summary>
    /// Optional - UserId (username) is now obtained from X-User-Id header via CurrentUserService.
    /// This field is kept for backwards compatibility but is no longer required.
    /// </summary>
    public string? UserId { get; set; }
}
