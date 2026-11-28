namespace SistemaGestionGA.Domain.Entities;

public enum EstadoGuardia
{
    Abierta = 1,
    Cerrada = 2,
    CerradaPorSistema = 3 // Cierre automático a las 2:00 AM por Hangfire
}

public class Guardia
{
    public int Id { get; set; }
    public DateOnly FechaGuardia { get; set; }
    public int UsuarioResponsableId { get; set; }
    public string ResponsableNombre { get; set; } = string.Empty;
    public string ResponsableEmail { get; set; } = string.Empty;

    public DateTime FechaAperturaUtc { get; set; } = DateTime.UtcNow;
    public DateTime? FechaCierreUtc { get; set; }

    public EstadoGuardia Estado { get; set; } = EstadoGuardia.Abierta;

    /// <summary>
    /// Marcado manualmente desde el modal de apertura
    /// </summary>
    public bool EsDiaFestivo { get; set; } = false;
    public string? MotivoFestivo { get; set; }

    public string? ObservacionesCierre { get; set; }

    // Tarifa fija de nómina ($750 MXN)
    public decimal MontoPagoDia { get; set; } = 750.00m;
    public bool PagoProcesado { get; set; } = false;

    // Colección de actividades asociadas
    public ICollection<Actividad> Actividades { get; set; } = new List<Actividad>();
}
