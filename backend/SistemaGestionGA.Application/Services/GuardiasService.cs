
using Microsoft.EntityFrameworkCore;
using SistemaGestionGA.Application.Interfaces;
using SistemaGestionGA.Infrastructure.Persistence;

namespace SistemaGestionGA.API.Services;

public sealed class GuardiasService : IGuardiasService
{
    private readonly ApplicationDbContext _context;

    private static readonly TimeZoneInfo MexicoTz =
        TimeZoneInfo.FindSystemTimeZoneById(
            "Central Standard Time (Mexico)"
        );

    public GuardiasService(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task CerrarGuardiasVencidasJobAsync()
    {
        var ahoraUtc = DateTime.UtcNow;

        var ahoraMexico =
            TimeZoneInfo.ConvertTimeFromUtc(
                ahoraUtc,
                MexicoTz
            );

        var fechaMexico =
            DateOnly.FromDateTime(ahoraMexico);

        // Cerrar únicamente guardias de fechas anteriores.
        // No cerrar guardias correspondientes al día actual.
        var guardiasVencidas = await _context.Guardias
            .Where(g =>
                g.Estado == "ABIERTA" &&
                g.Fecha < fechaMexico)
            .ToListAsync();

        if (guardiasVencidas.Count == 0)
        {
            return;
        }

        foreach (var guardia in guardiasVencidas)
        {
            guardia.Estado = "CERRADA";
            guardia.FechaCierreUtc = ahoraUtc;

            guardia.ObservacionesEntrega =
                "Guardia cerrada automáticamente por el sistema.";
        }

        await _context.SaveChangesAsync();
    }
}
