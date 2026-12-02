
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace SistemaGestionGA.Application.DTOs;

// =======================================================
// DTO DE CONSULTA DE GUARDIA
// =======================================================



public record GuardiaDto(
    int Id,
    string Folio,
    int UsuarioId,
    string UsuarioNombre,
    string UsuarioEmail,
    int UnidadId,
    string UnidadNombre,
    int? DepartamentoId,
    string? DepartamentoNombre,
    DateOnly Fecha,
    string DiaSemana,
    bool EsDiaFestivo,
    string? MotivoDiaFestivo,
    bool EsGuardiaAdicional,
    string? MotivoGuardiaAdicional,
    string Estado,
    string EstadoPago,
    decimal MontoPago,
    int TotalActividades,
    DateTime FechaCreacionUtc,
    IReadOnlyList<GuardiaActividadDto>? Actividades = null,
IReadOnlyList<ActividadGeneralGuardiaDto>? ActividadesGenerales = null
);

// =======================================================
// DTO PARA REGISTRAR GUARDIA
// =======================================================

public record CrearGuardiaDto(
    [Required]
    [Range(1, int.MaxValue)]
    int UnidadId,

    [Required]
    DateOnly Fecha,

    bool EsDiaFestivo,

    [MaxLength(1000)]
    string? MotivoDiaFestivo,

    bool EsGuardiaAdicional,

    [MaxLength(1000)]
    string? MotivoGuardiaAdicional
);

// =======================================================
// DTO DE ACTIVIDAD DE GUARDIA
// Conservado para la siguiente fase.
// =======================================================

public record GuardiaActividadDto(
    int Id,
    int GuardiaId,
    TimeOnly HoraInicio,
    TimeOnly HoraFin,
    int DuracionMinutos,
    string TipoActividad,
    string Titulo,
    string Descripcion,
    string? Solucion,
    string Estado,
    int? TicketRelacionadoId,
    string? FolioTicket,
    bool RequiereSeguimientoLunes,
    string? DetalleSeguimiento,
    DateTime FechaCreacionUtc
);
//DTO PARA ACTIVIDADES GENERALES
public record ActividadGeneralGuardiaDto(
    int Id,
    string Codigo,
    string Titulo,
    string? Descripcion,
    DateOnly? FechaInicio,
    DateOnly? FechaVencimiento,
    string? EstadoActividad,
    string? Prioridad,
    decimal PorcentajeAvance,
    bool EsDeGuardia,
    string TipoJornada
);

// =======================================================
// DTO PARA REGISTRAR ACTIVIDADES
// Se integrará con Actividades en la fase 3B.
// =======================================================

public record GuardarGuardiaActividadDto(
    [Required]
    TimeOnly HoraInicio,

    [Required]
    TimeOnly HoraFin,

    [Required, MaxLength(60)]
    string TipoActividad,

    [Required, MaxLength(250)]
    string Titulo,

    [Required]
    string Descripcion,

    string? Solucion,

    [Required, MaxLength(30)]
    string Estado,

    int? TicketRelacionadoId,

    string? FolioTicketExterno,

    bool RequiereSeguimientoLunes,

    string? DetalleSeguimiento
);
