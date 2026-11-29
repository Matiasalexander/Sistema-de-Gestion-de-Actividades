using Microsoft.EntityFrameworkCore;
using SistemaGestionGA.Domain.Entities;
using SistemaGestionGA.Domain.Enums;
using SistemaGestionGA.Infrastructure.Persistence;

namespace SistemaGestionGA.Application.Services;

public class GuardiasService : IGuardiasService
{
    private readonly ApplicationDbContext _context;
    private static readonly TimeZoneInfo MexicoTz = TimeZoneInfo.FindSystemTimeZoneById("Central Standard Time (Mexico)");

    // Miembros autorizados para cobro de $750/día
    private static readonly HashSet<string> MiembrosPagoAutorizados = new(StringComparer.OrdinalIgnoreCase)
    {
        "angel.och@grupoandersons.com",
        "matias.arceo@grupoandersons.com",
        "soporte.guardia@grupoandersons.com"
    };

    public GuardiasService(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<Guardia> AbrirGuardiaAsync(int usuarioId, string usuarioNombre, string usuarioEmail, AbrirGuardiaRequestDto request, CancellationToken ct = default)
    {
        var ahoraMexico = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, MexicoTz);
        var fechaHoy = DateOnly.FromDateTime(ahoraMexico);
        var diaSemana = ahoraMexico.DayOfWeek;

        bool esFinDeSemana = diaSemana == DayOfWeek.Saturday || diaSemana == DayOfWeek.Sunday;

        // Regla: Entre semana es OBLIGATORIO que se marque la casilla de Día Festivo
        if (!esFinDeSemana && !request.EsDiaFestivo)
        {
            throw new InvalidOperationException(
                $"Hoy es {ahoraMexico:dddd}. Las guardias entre semana solo pueden aperturarse si marcas la casilla de 'Día festivo'.");
        }

        var guardiaExistente = await _context.Guardias
            .FirstOrDefaultAsync(g => g.FechaGuardia == fechaHoy && g.Estado == EstadoGuardia.Abierta, ct);

        if (guardiaExistente != null)
        {
            throw new InvalidOperationException($"Ya existe una guardia activa abierta por {guardiaExistente.ResponsableNombre}.");
        }

        var nuevaGuardia = new Guardia
        {
            FechaGuardia = fechaHoy,
            UsuarioResponsableId = usuarioId,
            ResponsableNombre = usuarioNombre,
            ResponsableEmail = usuarioEmail,
            FechaAperturaUtc = DateTime.UtcNow,
            Estado = EstadoGuardia.Abierta,
            EsDiaFestivo = request.EsDiaFestivo,
            MotivoFestivo = request.EsDiaFestivo ? request.MotivoFestivo : null,
            MontoPagoDia = 750.00m
        };

        _context.Guardias.Add(nuevaGuardia);
        await _context.SaveChangesAsync(ct);

        return nuevaGuardia;
    }

    public async Task<ActividadResumenDto> RegistrarActividadGuardiaAsync(int guardiaId, CrearActividadGuardiaDto dto, CancellationToken ct = default)
    {
        var guardia = await _context.Guardias.FindAsync(new object[] { guardiaId }, ct)
            ?? throw new KeyNotFoundException("Guardia no encontrada.");

        if (guardia.Estado != EstadoGuardia.Abierta)
        {
            throw new InvalidOperationException("No se pueden registrar actividades en una guardia cerrada.");
        }

        var estadoCompletado = await _context.EstadosActividad
            .FirstOrDefaultAsync(e => e.EsFinal || e.Codigo == "COMPLETADA" || e.Codigo == "RESUELTA", ct)
            ?? throw new InvalidOperationException("Estado final no configurado en catálogo.");

        // La actividad hereda automáticamente la jornada según la apertura
        var tipoJornada = guardia.EsDiaFestivo 
            ? TipoJornadaActividad.DiaFestivo 
            : TipoJornadaActividad.FinDeSemana;

        var actividad = new Actividad
        {
            Codigo = $"GRD-{DateTime.UtcNow:yyyyMMdd}-{new Random().Next(100, 999)}",
            Titulo = dto.Titulo,
            Descripcion = dto.Descripcion,
            UnidadId = dto.UnidadId,
            PrioridadId = dto.PrioridadId,
            EstadoActividadId = estadoCompletado.Id,
            PorcentajeAvance = 100,
            FechaInicio = DateTime.UtcNow,
            FechaFinalizacionRealUtc = DateTime.UtcNow,
            TiempoEstimadoMinutos = dto.MinutosDedicados,
            TiempoTrabajadoMinutos = dto.MinutosDedicados,

            TipoJornada = tipoJornada,
            EsDeGuardia = true,
            GuardiaId = guardia.Id,

            FechaCreacionUtc = DateTime.UtcNow
        };

        _context.Actividades.Add(actividad);
        await _context.SaveChangesAsync(ct);

        return new ActividadResumenDto
        {
            Id = actividad.Id,
            Codigo = actividad.Codigo,
            Titulo = actividad.Titulo,
            TipoJornada = actividad.TipoJornada.ToString(),
            TipoJornadaNombre = actividad.TipoJornada.ToEtiquetaLegible(), // "Fin de semana" o "Día festivo"
            EsDeGuardia = actividad.EsDeGuardia,
            GuardiaId = actividad.GuardiaId
        };
    }

    public async Task CerrarGuardiasVencidasJobAsync()
    {
        var guardiasAbiertas = await _context.Guardias
            .Where(g => g.Estado == EstadoGuardia.Abierta)
            .ToListAsync();

        foreach (var guardia in guardiasAbiertas)
        {
            guardia.Estado = EstadoGuardia.CerradaPorSistema;
            guardia.FechaCierreUtc = DateTime.UtcNow;
            guardia.ObservacionesCierre = "Cierre automático programado por Hangfire (02:00 AM).";
        }

        if (guardiasAbiertas.Any())
        {
            await _context.SaveChangesAsync();
        }
    }
}
