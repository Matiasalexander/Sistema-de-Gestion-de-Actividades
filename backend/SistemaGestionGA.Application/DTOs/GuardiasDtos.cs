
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
    string Titulo,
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
IReadOnlyList<ActividadGeneralGuardiaDto>? ActividadesGenerales = null,
int? UbicacionId = null,
string? UbicacionNombre = null
);

// =======================================================
// DTO PARA REGISTRAR GUARDIA
// =======================================================

public record CrearGuardiaDto(
    [Required, MaxLength(250)]
    string Titulo,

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
string? MotivoGuardiaAdicional,

int? UbicacionId = null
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

//DTOS PARA LA VISTA PREVIA DE CORTES DE GUARDIA
public record GuardiaCortePreviewDto(
    DateOnly FechaInicio,
    DateOnly FechaFin,
    int TotalGuardias,
    int TotalColaboradores,
    decimal MontoTotal,
    IReadOnlyList<GuardiaCorteColaboradorPreviewDto> Colaboradores
); //RESUMEN GENERAL DEL CORTE A PAGAR
public record GuardiaCorteColaboradorPreviewDto(
    int UsuarioId,
    string UsuarioNombre,
    string UsuarioEmail,
    int TotalGuardias,
    decimal MontoTotal,
    IReadOnlyList<GuardiaCorteGuardiaPreviewDto> Guardias
); //AGRUPA LAS GUARDIAS E IMPORTES DE CADA COLABORADOR
public record GuardiaCorteGuardiaPreviewDto(
    int GuardiaId,
    string Folio,
    DateOnly Fecha,
    string UnidadNombre,
    bool EsGuardiaAdicional,
    decimal MontoPago,
    int? UbicacionId = null,
    string? UbicacionNombre = null
); //DETALLE PREVIEW DE CADA GUARDIA
//UNO DEPENDE DEL OTRO NO ELIMINAR

public record CrearGuardiaCorteDto(
    DateOnly FechaInicio,
    DateOnly FechaFin,
    string? Observaciones
);
public record GuardiaCorteCreadoDto(
    int Id,
    string Folio,
    DateOnly FechaInicio,
    DateOnly FechaFin,
    string Estado,
    int TotalGuardias,
    int TotalColaboradores,
    decimal MontoTotal,
    DateTime FechaCreacionUtc
);


// =======================================================
// HISTORIAL DE CORTES DE GUARDIA
// =======================================================

public record GuardiaCorteHistorialDto(
    int Id,
    string Folio,
    DateOnly FechaInicio,
    DateOnly FechaFin,
    string Estado,
    DateTime FechaCreacionUtc,
    DateTime? FechaEnvioUtc,
    int TotalGuardias,
    int TotalColaboradores,
    decimal MontoTotal
);

// =======================================================
// DETALLE COMPLETO DE UN CORTE
// =======================================================

public record GuardiaCorteDetalleDto(
    int Id,
    string Folio,
    DateOnly FechaInicio,
    DateOnly FechaFin,
    string Estado,
    DateTime FechaCreacionUtc,
    DateTime? FechaEnvioUtc,
    string? DestinatariosCorreo,
    string? Observaciones,
    string GeneradoPorUsuarioNombre,
    int TotalGuardias,
    int TotalColaboradores,
    decimal MontoTotal,
    
    IReadOnlyList<GuardiaCorteColaboradorDetalleDto> Colaboradores
);

// =======================================================
// DESGLOSE POR COLABORADOR
// =======================================================

public record GuardiaCorteColaboradorDetalleDto(
    int UsuarioId,
    string UsuarioNombre,
    string UsuarioEmail,
    int TotalGuardias,
    decimal MontoTotal,
    IReadOnlyList<GuardiaCorteGuardiaDetalleDto> Guardias
);

// =======================================================
// DETALLE INDIVIDUAL DE GUARDIA EN UN CORTE
// =======================================================

public record GuardiaCorteGuardiaDetalleDto(
    int GuardiaId,
    string Folio,
    DateOnly Fecha,
    string UnidadNombre,
    bool EsGuardiaAdicional,
    decimal MontoSolicitado,
    string EstadoPago,
    bool PagoConfirmado,
    DateTime? FechaConfirmacionUtc,
    int? UbicacionId = null,
    string? UbicacionNombre = null
);