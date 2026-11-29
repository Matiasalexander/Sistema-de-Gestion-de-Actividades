
using System;
using System.Collections.Generic;

namespace SistemaGestionGA.Domain.Entities;

// ==========================================================
// CORTE DE GUARDIAS
// Representa una solicitud de pago generada por gerencia.
// ==========================================================

public class GuardiaCorte
{
    public int Id { get; set; }

    public string Folio { get; set; } = string.Empty;

    // Periodo consultado
    public DateOnly FechaInicio { get; set; }

    public DateOnly FechaFin { get; set; }

    // Gerente que genera la solicitud
    public int GeneradoPorUsuarioId { get; set; }

    public Usuario? GeneradoPorUsuario { get; set; }

    // Estado del corte
    // BORRADOR, PENDIENTE_ENVIO, ENVIADO,
    // ERROR_ENVIO
    public string Estado { get; set; } = "BORRADOR";

    public DateTime FechaCreacionUtc { get; set; }
        = DateTime.UtcNow;

    public DateTime? FechaEnvioUtc { get; set; }

    public string? DestinatariosCorreo { get; set; }

    public string? Observaciones { get; set; }

    // Guardias incluidas en esta solicitud
    public List<GuardiaCorteDetalle> Detalles { get; set; }
        = new();
}
