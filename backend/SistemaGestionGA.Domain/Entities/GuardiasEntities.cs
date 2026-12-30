
using System;
using System.Collections.Generic;

namespace SistemaGestionGA.Domain.Entities;

// ==========================================================
// GUARDIA
// Una guardia corresponde a un colaborador y una fecha.
// ==========================================================

public class Guardia
{
    public int Id { get; set; }

    public string Folio { get; set; } = string.Empty;
    public string Titulo {get; set;} = string.Empty;

    // Colaborador que realiza la guardia
    public int UsuarioId { get; set; }
    public Usuario? Usuario { get; set; }

    // Relaciones organizacionales existentes (opcionales)
    public int? UnidadId { get; set; }
    public Unidad? Unidad { get; set; }
    public int? UbicacionId { get; set; }
    public Ubicacion? Ubicacion { get; set; }

    public int? DepartamentoId { get; set; }
    public Departamento? Departamento { get; set; }

    // Fecha de la guardia
    public DateOnly Fecha { get; set; }

    // Día festivo
    public bool EsDiaFestivo { get; set; }
    public string? MotivoDiaFestivo { get; set; }

    // Guardia adicional
    public bool EsGuardiaAdicional { get; set; }
    public string? MotivoGuardiaAdicional { get; set; }

    // Estado operativo
    public string Estado { get; set; } = "REGISTRADA";

    // Estado independiente del pago
    // PENDIENTE, SOLICITADO, PAGADO
    public string EstadoPago { get; set; } = "PENDIENTE";

    public decimal MontoPago { get; set; } = 750.00m;

    // Auditoría
// Auditoría
public DateTime FechaCreacionUtc { get; set; }
    = DateTime.UtcNow;

// Compatibilidad temporal con el controlador anterior
public DateTime? FechaCierreUtc { get; set; }

// Control de pagos
public DateTime? FechaSolicitudPagoUtc { get; set; }

public DateTime? FechaConfirmacionPagoUtc { get; set; }

    // Actividades de la guardia
    public List<GuardiaActividad> Actividades { get; set; }
        = new();

    // ======================================================
    // COMPATIBILIDAD TEMPORAL
    // Propiedades usadas por la implementación anterior.
    // Se retirarán cuando se adapte el controlador y EF Core.
    // ======================================================

    public string NombreUsuario { get; set; } = string.Empty;

    public DateTime FechaInicioUtc { get; set; }

    public DateTime? FechaFinUtc { get; set; }

    public TimeOnly? HoraInicioTurno { get; set; }

    public TimeOnly? HoraFinTurno { get; set; }

    public string? ObservacionesEntrega { get; set; }

    public bool EsGuardiaExtraordinaria { get; set; }
}

// ==========================================================
// GUARDIA ACTIVIDAD
// Registro técnico de una incidencia atendida.
// ==========================================================

public class GuardiaActividad
{
    public int Id { get; set; }

    public int GuardiaId { get; set; }
    public Guardia? Guardia { get; set; }

    // Horarios de la actividad, no de la guardia
    public TimeOnly HoraInicio { get; set; }
    public TimeOnly HoraFin { get; set; }

    public int DuracionMinutos { get; set; }

    public string TipoActividad { get; set; }
        = "Soporte Remoto";

    public string Titulo { get; set; } = string.Empty;

    public string Descripcion { get; set; } = string.Empty;

    public string? Solucion { get; set; }

    public string Estado { get; set; } = "COMPLETADA";

    // Ticket relacionado, cuando exista
    public int? TicketRelacionadoId { get; set; }
    public Ticket? TicketRelacionado { get; set; }

    public string? FolioTicketExterno { get; set; }

    // Seguimiento
    public bool RequiereSeguimientoLunes { get; set; }

    public string? DetalleSeguimiento { get; set; }

    // Auditoría
    public DateTime FechaCreacionUtc { get; set; }
        = DateTime.UtcNow;
}
