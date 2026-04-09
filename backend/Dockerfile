FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY Redatium.Api/Redatium.Api.csproj Redatium.Api/
RUN dotnet restore Redatium.Api/Redatium.Api.csproj
COPY . .
WORKDIR /src/Redatium.Api
RUN dotnet publish -c Release -o /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:8.0
WORKDIR /app
COPY --from=build /app/publish .
EXPOSE 8080
ENV ASPNETCORE_URLS=http://+:8080
ENTRYPOINT ["dotnet", "Redatium.Api.dll"]
