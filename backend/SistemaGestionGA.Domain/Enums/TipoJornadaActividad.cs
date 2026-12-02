namespace SistemaGestionGA.Domain.Enums;

public enum TipoJornadaActividad
{
    EntreSemana = 1,
    FinDeSemana = 2,
    DiaFestivo = 3
}

public static class TipoJornadaExtensions
{
    /// <summary>
    /// Retorna la etiqueta formateada para listas, JSON de salida y reportes
    /// </summary>
    public static string ToEtiquetaLegible(this TipoJornadaActividad tipo) => tipo switch
    {
        TipoJornadaActividad.EntreSemana => "Entre semana",
        TipoJornadaActividad.FinDeSemana => "Fin de semana",
        TipoJornadaActividad.DiaFestivo  => "Día festivo",
        _ => "Entre semana"
    };
}
