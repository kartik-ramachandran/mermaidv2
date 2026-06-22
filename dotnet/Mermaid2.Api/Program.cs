using System.Net.Http.Json;

// The .NET tier owns the PRODUCT concerns: this is where auth, persistence,
// orgs/sharing, versioning, and billing live as you build them out. It does NOT
// run the diagram engine — it delegates rendering to the Node render service
// (the TS core's headless sidecar). That separation is the whole architecture:
// each runtime does what it is best at.

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddCors(o => o.AddDefaultPolicy(p =>
    p.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod()));

// The render service base URL is configuration, not code (see appsettings.json).
var renderServiceUrl = builder.Configuration["RenderService:BaseUrl"] ?? "http://localhost:5191";
builder.Services.AddHttpClient("render", c => c.BaseAddress = new Uri(renderServiceUrl));

var app = builder.Build();
app.UseCors();

app.MapGet("/health", () => Results.Ok(new { ok = true, tier = "dotnet-api" }));
app.MapGet("/api/integrations", () => Results.Ok(new
{
    editor = new[] { "GitHub", "GitLab", "Azure DevOps", "Notion", "Obsidian", "VS Code", "JetBrains", "Confluence" },
    exports = new[] { "svg", "png", "markdown", "mmd" },
    ai = new[] { "OpenAI-compatible", "OpenRouter", "Ollama", "LM Studio", "vLLM" },
    communityCatalog = "https://mermaid.js.org/ecosystem/integrations-community.html"
}));

// POST /api/diagrams/render  { text }  ->  { svg }
// In a real product this is where you'd check auth, look up the diagram by id,
// persist a new version, enforce quotas, etc. — then call the engine.
app.MapPost("/api/diagrams/render", async (RenderRequest req, IHttpClientFactory factory) =>
{
    if (string.IsNullOrWhiteSpace(req.Text))
        return Results.BadRequest(new { error = "text is required" });

    var client = factory.CreateClient("render");
    try
    {
        var upstream = await client.PostAsJsonAsync("/render", new { text = req.Text, theme = req.Theme });
        var payload = await upstream.Content.ReadFromJsonAsync<RenderResponse>();

        return upstream.IsSuccessStatusCode
            ? Results.Ok(payload)
            : Results.Json(payload, statusCode: (int)upstream.StatusCode);
    }
    catch (HttpRequestException)
    {
        return Results.Problem("Render service is unreachable. Is @mermaid2/render-service running?",
            statusCode: 503);
    }
});

app.MapPost("/api/diagrams/validate", async (RenderRequest req, IHttpClientFactory factory) =>
{
    if (string.IsNullOrWhiteSpace(req.Text)) return Results.BadRequest(new { valid = false, error = "text is required" });
    var client = factory.CreateClient("render");
    try
    {
        var upstream = await client.PostAsJsonAsync("/validate", new { text = req.Text });
        var payload = await upstream.Content.ReadAsStringAsync();
        return Results.Content(payload, "application/json", statusCode: (int)upstream.StatusCode);
    }
    catch (HttpRequestException)
    {
        return Results.Problem("Render service is unreachable.", statusCode: 503);
    }
});

app.MapPost("/api/ai/generate", async (AiRequest req, IHttpClientFactory factory) =>
{
    if (string.IsNullOrWhiteSpace(req.Prompt)) return Results.BadRequest(new { error = "prompt is required" });
    var client = factory.CreateClient("render");
    try
    {
        var upstream = await client.PostAsJsonAsync("/ai/generate", new { prompt = req.Prompt, currentCode = req.CurrentCode });
        var payload = await upstream.Content.ReadAsStringAsync();
        return Results.Content(payload, "application/json", statusCode: (int)upstream.StatusCode);
    }
    catch (HttpRequestException)
    {
        return Results.Problem("AI/render service is unreachable.", statusCode: 503);
    }
});

app.Run();

record RenderRequest(string Text, object? Theme);
record RenderResponse(string? Svg, string? Error);
record AiRequest(string Prompt, string? CurrentCode);
