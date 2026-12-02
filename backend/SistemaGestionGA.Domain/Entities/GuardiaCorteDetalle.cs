
using System;

namespace SistemaGestionGA.Domain.Entities;

// ==========================================================
// DETALLE DE CORTE
// Una guardia individual incluida en una solicitud.
// ==========================================================

public class GuardiaCorteDetalle
{
    public int Id { get; set; }

    // Corte al que pertenece
    public int GuardiaCorteId { get; set; }

    public GuardiaCorte? GuardiaCorte { get; set; }

    // Guardia incluida
    public int GuardiaId { get; set; }

    public Guardia? Guardia { get; set; }

    // Colaborador al que corresponde el pago
    public int UsuarioId { get; set; }

    public Usuario? Usuario { get; set; }

    // Importe registrado al generar el corte
    public decimal MontoSolicitado { get; set; }

    // Estado individual
    // SOLICITADO, PAGADO
    public string EstadoPago { get; set; } = "SOLICITADO";

    // Confirmación exclusiva del colaborador
    public bool PagoConfirmado { get; set; }

    public int? ConfirmadoPorUsuarioId { get; set; }

    public Usuario? ConfirmadoPorUsuario { get; set; }

    public DateTime? FechaConfirmacionUtc { get; set; }
}
