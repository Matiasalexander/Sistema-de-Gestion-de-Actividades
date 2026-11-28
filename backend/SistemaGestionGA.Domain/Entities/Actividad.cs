namespace SistemaGestionGA.Domain.Entities;

public partial class Actividad
{
    // ... Propiedades existentes (Id, Codigo, Titulo, EstadoActividadId, etc.) ...

    /// <summary>
    /// Clasificador de origen/jornada en BD (Enum o String)
    /// </summary>
    public TipoJornadaActividad TipoJornada { get; set; } = TipoJornadaActividad.EntreSemana;

    /// <summary>
    /// Propiedad calculada o mapeada en DTOs para serializar: "Entre semana", "Fin de semana", "Día festivo"
    /// </summary>
    public string TipoJornadaNombre => TipoJornada.ToEtiquetaLegible();

    /// <summary>
    /// Booleano rápido para filtrar reportes de guardia
    /// </summary>
    public bool EsDeGuardia { get; set; } = false;

    /// <summary>
    /// Relación con el turno de guardia activo
    /// </summary>
    public int? GuardiaId { get; set; }
    public virtual Guardia? Guardia { get; set; }
}