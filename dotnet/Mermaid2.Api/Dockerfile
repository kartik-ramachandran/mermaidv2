# .NET product API image. Build context = repo root:
#   docker build -f dotnet/Mermaid2.Api/Dockerfile -t mermaid2-api .
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY dotnet/Mermaid2.Api/Mermaid2.Api.csproj ./Mermaid2.Api/
RUN dotnet restore ./Mermaid2.Api/Mermaid2.Api.csproj
COPY dotnet/Mermaid2.Api/ ./Mermaid2.Api/
RUN dotnet publish ./Mermaid2.Api/Mermaid2.Api.csproj -c Release -o /app

FROM mcr.microsoft.com/dotnet/aspnet:8.0
WORKDIR /app
COPY --from=build /app ./
ENV ASPNETCORE_URLS=http://+:5080
ENV RenderService__BaseUrl=http://render-service:5191
EXPOSE 5080
ENTRYPOINT ["dotnet", "Mermaid2.Api.dll"]
