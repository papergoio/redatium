namespace Redatium.Api.Common.Exceptions;

public class TechnicalException : Exception
{
    public string Code { get; set; }
    public string Description { get; set; }

    public TechnicalException(string code, string description) : base(description)
    {
        Code = code;
        Description = description;
    }
}
