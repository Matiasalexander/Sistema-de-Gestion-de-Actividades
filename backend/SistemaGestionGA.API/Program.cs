using System.Text;
using System.Threading.RateLimiting;
//fuentes de pdfsharp
using PdfSharp.Fonts;
using Hangfire;
using Hangfire.MemoryStorage;

using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;

using SistemaGestionGA.API.Hubs;
using SistemaGestionGA.API.Middleware;
using SistemaGestionGA.API.Security;
using SistemaGestionGA.API.Services;

using SistemaGestionGA.Application.Interfaces;

using SistemaGestionGA.Infrastructure.Persistence;
using SistemaGestionGA.Infrastructure.Security;

var builder = WebApplication.CreateBuilder(args);

// ============================================================
// 1. CONFIGURACIÓN DE BASE DE DATOS
// ============================================================

var usarInMemory = builder.Configuration
    .GetValue<bool>("UseInMemoryDatabase");

var connectionString = builder.Configuration
    .GetConnectionString("DefaultConnection");

if (!usarInMemory && string.IsNullOrWhiteSpace(connectionString))
{
    throw new InvalidOperationException(
        "No se configuró ConnectionStrings:DefaultConnection.");
}

if (!usarInMemory)
{
    builder.Services.AddDbContext<ApplicationDbContext>(options =>
    {
        options.UseSqlServer(
            connectionString,
            sql =>
            {
                sql.MigrationsAssembly(
                    "SistemaGestionGA.Infrastructure");
            });

        options.ConfigureWarnings(w =>
            w.Ignore(
                Microsoft.EntityFrameworkCore.Diagnostics
                    .RelationalEventId.PendingModelChangesWarning));
    });
}

// ============================================================
// 2. REGISTRO DE SERVICIOS
// ============================================================

builder.Services.AddHttpContextAccessor();

builder.Services.AddScoped<
    ICurrentUserService,
    CurrentUserService>();

builder.Services.AddScoped<JwtTokenService>();

builder.Services.AddScoped<
    IRealtimeNotificationService,
    RealtimeNotificationService>();

builder.Services.AddScoped<SlaMonitorJob>();

builder.Services.AddScoped<
    IPasswordRecoveryMailer,
    PasswordRecoveryMailer>();

    builder.Services.AddScoped<IGuardiaCorteMailer, GuardiaCorteMailer>();
    //Generador de pdf
    builder.Services.AddScoped<
    IGuardiaCortePdfService,
    GuardiaCortePdfService>();
    //envio por correo
    builder.Services.AddScoped<
    IGuardiaCorteEmailService,
    GuardiaCorteEmailService>();

// El servicio de Guardias ahora pertenece a API.Services.
// La interfaz continúa en Application.Interfaces.

builder.Services.AddScoped<
    IGuardiasService,
    GuardiasService>();

// ============================================================
// 3. LIMITADOR DE SOLICITUDES
// ============================================================

// Límites independientes; no confiar en cabeceras IP enviadas por clientes.
builder.Services.AddSingleton(new PartitionedRateLimiterEmail());
builder.Services.AddRateLimiter(options =>
{
    foreach (var policy in new[] { "password-recovery", "password-reset" })
    {
        options.AddPolicy(policy, context => RateLimitPartition.GetFixedWindowLimiter(
            context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 30, Window = TimeSpan.FromMinutes(15),
                QueueLimit = 0, AutoReplenishment = true
            }));
    }
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = async (context, ct) =>
    {
        var seconds = context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retry)
            ? Math.Max(1, (int)Math.Ceiling(retry.TotalSeconds)) : 900;
        context.HttpContext.Response.Headers["Retry-After"] = seconds.ToString();
        await context.HttpContext.Response.WriteAsJsonAsync(new { mensaje = "Demasiadas solicitudes. Intenta nuevamente más tarde." }, ct);
    };
});

// ============================================================
// 4. CONFIGURACIÓN JWT
// ============================================================

var jwtSecret = builder.Configuration["Jwt:Secret"];

if (string.IsNullOrWhiteSpace(jwtSecret) ||
    Encoding.UTF8.GetByteCount(jwtSecret) < 32)
{
    throw new InvalidOperationException(
        "Jwt:Secret no está configurado correctamente. " +
        "Debe contener al menos 32 bytes.");
}

var jwtIssuer =
    builder.Configuration["Jwt:Issuer"]
    ?? "SistemaGestionGA.API";

var jwtAudience =
    builder.Configuration["Jwt:Audience"]
    ?? "SistemaGestionGA.Web";

builder.Services
    .AddAuthentication(
        JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters =
            new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidateAudience = true,
                ValidateLifetime = true,
                ValidateIssuerSigningKey = true,

                ValidIssuer = jwtIssuer,
                ValidAudience = jwtAudience,

                IssuerSigningKey =
                    new SymmetricSecurityKey(
                        Encoding.UTF8.GetBytes(jwtSecret)),

                ClockSkew = TimeSpan.FromMinutes(1)
            };

        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                var accessToken =
                    context.Request.Query["access_token"];

                var path =
                    context.HttpContext.Request.Path;

                if (!string.IsNullOrEmpty(accessToken) &&
                    path.StartsWithSegments(
                        "/hubs/notificaciones"))
                {
                    context.Token = accessToken;
                }

                return Task.CompletedTask;
            }
        };
    });

// ============================================================
// 5. AUTORIZACIÓN Y PERMISOS
// ============================================================

builder.Services.AddSingleton<
    IAuthorizationPolicyProvider,
    PermisoPolicyProvider>();

builder.Services.AddSingleton<
    IAuthorizationHandler,
    PermisoAuthorizationHandler>();

builder.Services.AddAuthorization();

// ============================================================
// 6. SIGNALR Y HANGFIRE
// ============================================================

builder.Services.AddSignalR();

builder.Services.AddHangfire(config =>
{
    config
        .SetDataCompatibilityLevel(
            CompatibilityLevel.Version_180)
        .UseSimpleAssemblyNameTypeSerializer()
        .UseRecommendedSerializerSettings()
        .UseMemoryStorage();
});

builder.Services.AddHangfireServer();

// ============================================================
// 7. CORS
// ============================================================

const string productionFrontend = "https://sistemagestionga-web-prod-dzahfaexf4dehne2.mexicocentral-01.azurewebsites.net";
var allowedOrigins = builder.Configuration
    .GetSection("Cors:AllowedOrigins")
    .Get<string[]>()
    ?? new[]
    {
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    };

builder.Services.AddCors(options =>
{
    options.AddPolicy("CorporativoCors", policy =>
    {
        policy
            .WithOrigins(allowedOrigins.Append(productionFrontend).Distinct().ToArray())
            .WithExposedHeaders("Retry-After")
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();
    });
});

// ============================================================
// 8. CONTROLADORES Y SWAGGER
// ============================================================

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();

builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc(
        "v1",
        new OpenApiInfo
        {
            Title =
                "Sistema de Gestión GA - API Corporativa",

            Version = "v1.0",

            Description =
                "Plataforma integral de gestión de " +
                "proyectos, actividades, tableros, " +
                "mesa de ayuda (tickets) y SLA."
        });

    var securityScheme =
        new OpenApiSecurityScheme
        {
            Name = "Authorization",

            Description =
                "Ingrese el token JWT en formato: Bearer {token}",

            In = ParameterLocation.Header,
            Type = SecuritySchemeType.Http,
            Scheme = "bearer",
            BearerFormat = "JWT",

            Reference = new OpenApiReference
            {
                Type = ReferenceType.SecurityScheme,
                Id = "Bearer"
            }
        };

    c.AddSecurityDefinition(
        "Bearer",
        securityScheme);

    c.AddSecurityRequirement(
        new OpenApiSecurityRequirement
        {
            {
                securityScheme,
                Array.Empty<string>()
            }
        });
});

// ============================================================
// 9. CONSTRUIR APLICACIÓN
// ============================================================

var app = builder.Build();

// ============================================================
// 10. DIAGNÓSTICO DE CONEXIÓN SQL
// ============================================================

if (!usarInMemory)
{
    using var scope = app.Services.CreateScope();

    var db = scope.ServiceProvider
        .GetRequiredService<ApplicationDbContext>();

    try
    {
        await db.Database.OpenConnectionAsync();

        Console.WriteLine(
            "================================");

        Console.WriteLine(
            "CONEXIÓN SQL EXITOSA DESDE .NET");

        Console.WriteLine(
            $"Base de datos: " +
            $"{db.Database.GetDbConnection().Database}");

        Console.WriteLine(
            "================================");

        await db.Database.CloseConnectionAsync();
    }
    catch (Exception ex)
    {
        Console.WriteLine(
            "ERROR DE CONEXIÓN DESDE .NET:");

        Console.WriteLine(ex.ToString());
    }
}

Console.WriteLine(
    $"Entorno: {app.Environment.EnvironmentName}");

Console.WriteLine(
    $"Cadena SQL configurada: " +
    $"{!string.IsNullOrWhiteSpace(connectionString)}");

// ============================================================
// 11. MIDDLEWARE
// ============================================================

app.UseMiddleware<GlobalExceptionMiddleware>();

app.UseSwagger();

app.UseSwaggerUI(c =>
{
    c.SwaggerEndpoint(
        "/swagger/v1/swagger.json",
        "Sistema de Gestión GA API v1.0");
});

app.UseCors("CorporativoCors");

app.UseRateLimiter();

app.UseAuthentication();

app.UseAuthorization();

// ============================================================
// 12. ENDPOINTS
// ============================================================

app.MapControllers();

app.MapHub<NotificacionesHub>(
    "/hubs/notificaciones");

// ============================================================
// 13. INICIALIZACIÓN DE BASE DE DATOS
// ============================================================

// Se conserva el comportamiento actual del proyecto.
// Este bloque debe revisarse antes del siguiente despliegue
// productivo porque puede ejecutar migraciones y semillas.

if (!usarInMemory)
{
    using var scope = app.Services.CreateScope();

    var db = scope.ServiceProvider
        .GetRequiredService<ApplicationDbContext>();

    await DatabaseInitializer.InicializarYPoblarAsync(
        db,
        aplicarMigraciones: true);
}

// ============================================================
// 14. TAREAS RECURRENTES HANGFIRE
// ============================================================

using (var scope = app.Services.CreateScope())
{
    var recurringJobs = scope.ServiceProvider
        .GetService<IRecurringJobManager>();

    if (recurringJobs != null)
    {
        // Evaluación SLA de tickets cada 5 minutos.

        recurringJobs.AddOrUpdate<SlaMonitorJob>(
            "evaluacion-sla-tickets",
            job =>
                job.EjecutarEvaluacionSlaYActividadesAsync(),
            "*/5 * * * *");

        // Cierre automático de guardias a las 02:00 AM.
        // Zona horaria: Centro de México.

        recurringJobs.AddOrUpdate<IGuardiasService>(
            "cierre-automatico-guardias-2am",
            servicio =>
                servicio.CerrarGuardiasVencidasJobAsync(),
            "0 2 * * *",
            new RecurringJobOptions
            {
                TimeZone =
                    TimeZoneInfo.FindSystemTimeZoneById(
                        "Central Standard Time (Mexico)")
            });
    }
}

// ============================================================
// 15. INICIO DE LA APLICACIÓN
// ============================================================
//global fonts
GlobalFontSettings.UseWindowsFontsUnderWindows = true;

//inicializador
app.Run();

public partial class Program { }
