
using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using SistemaGestionGA.Application.DTOs;
using SistemaGestionGA.Application.Interfaces;
using SistemaGestionGA.Domain.Entities;
using SistemaGestionGA.Infrastructure.Persistence;
using SistemaGestionGA.Shared.Models;
using SistemaGestionGA.API.Services;

namespace SistemaGestionGA.API.Controllers;

[ApiController]
[Route("api/guardias")]
[Authorize]
public class GuardiasController(
    ApplicationDbContext db,
    ICurrentUserService currentUser,
    IGuardiaCortePdfService cortePdf,
    IGuardiaCorteEmailService corteEmail) : ControllerBase
{
    private const decimal TarifaGuardia = 750.00m;

    // ======================================================
    // SEGURIDAD
    // ======================================================

    private async Task<Usuario>
        ValidarAccesoDepartamentoSistemasAsync(
            CancellationToken ct)
    {
        var userId = currentUser.UsuarioId
            ?? throw new DomainRuleException(
                "Sesión no válida.",
                "NO_AUTENTICADO",
                401);

        var usuario = await db.Usuarios
            .Include(u => u.Departamento)
            .Include(u => u.UsuarioRoles)
                .ThenInclude(ur => ur.Rol)
            .FirstOrDefaultAsync(
                u => u.Id == userId && u.Activo,
                ct)
            ?? throw new DomainRuleException(
                "Usuario no encontrado o inactivo.",
                "NO_AUTENTICADO",
                401);

        var esAdmin = usuario.AccesoGlobalUnidades
            || usuario.UsuarioRoles.Any(r =>
                r.Rol != null &&
                (r.Rol.Codigo == "SUPER_ADMIN"
                 || r.Rol.Codigo == "ADMIN"));

        var departamento = usuario.Departamento?.Nombre
            ?? string.Empty;

        var codigoDepartamento =
            usuario.Departamento?.Codigo ?? string.Empty;

        var esSistemas =
            departamento.Contains(
                "Sistemas",
                StringComparison.OrdinalIgnoreCase)
            || departamento.Contains(
                "Tecnología",
                StringComparison.OrdinalIgnoreCase)
            || departamento.Contains(
                "TI",
                StringComparison.OrdinalIgnoreCase)
            || codigoDepartamento.Contains(
                "SISTEMA",
                StringComparison.OrdinalIgnoreCase)
            || codigoDepartamento.Contains(
                "TI",
                StringComparison.OrdinalIgnoreCase);

        if (!esSistemas && !esAdmin)
        {
            throw new DomainRuleException(
                "Acceso restringido al Departamento de Sistemas.",
                "ACCESO_DEPARTAMENTO_DENEGADO",
                403);
        }

        return usuario;
    }

    private async Task ValidarUbicacionAsync(
        int? ubicacionId,
        int? unidadId,
        CancellationToken ct)
    {
        if (!ubicacionId.HasValue)
            return;

        var ubicacionValida = await db.Ubicaciones
            .AsNoTracking()
            .AnyAsync(
                u => u.Id == ubicacionId.Value
                     && (!unidadId.HasValue || u.UnidadId == unidadId.Value)
                     && u.Activa,
                ct);

        if (!ubicacionValida)
        {
            throw new DomainRuleException(
                "La ubicación seleccionada no existe, "
                + "está inactiva o no pertenece a la unidad seleccionada.",
                "UBICACION_INVALIDA",
                400);
        }
    }
    // ======================================================
    // GET /api/guardias
    // LISTADO Y FILTROS
    // ======================================================

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<GuardiaDto>>>
        Listar(
            [FromQuery] DateOnly? fechaInicio,
            [FromQuery] DateOnly? fechaFin,
            [FromQuery] string? estadoPago,
            [FromQuery] int? usuarioId,
            CancellationToken ct)
    {
        await ValidarAccesoDepartamentoSistemasAsync(ct);

        if (fechaInicio.HasValue
            && fechaFin.HasValue
            && fechaInicio.Value > fechaFin.Value)
        {
            throw new DomainRuleException(
                "La fecha inicial no puede ser mayor a la final.",
                "RANGO_INVALIDO",
                400);
        }

        var query = db.Guardias
            .AsNoTracking()
            .Include(g => g.Usuario)
            .Include(g => g.Unidad)
            .Include(g => g.Ubicacion)
            .Include(g => g.Departamento)
            .Include(g => g.Actividades)
            .AsQueryable();

        if (fechaInicio.HasValue)
        {
            query = query.Where(
                g => g.Fecha >= fechaInicio.Value);
        }

        if (fechaFin.HasValue)
        {
            query = query.Where(
                g => g.Fecha <= fechaFin.Value);
        }

        if (usuarioId.HasValue)
        {
            query = query.Where(
                g => g.UsuarioId == usuarioId.Value);
        }

        if (!string.IsNullOrWhiteSpace(estadoPago))
        {
            var estadoNormalizado =
                estadoPago.Trim().ToUpperInvariant();

            if (estadoNormalizado != "PENDIENTE"
                && estadoNormalizado != "SOLICITADO"
                && estadoNormalizado != "PAGADO")
            {
                throw new DomainRuleException(
                    "Estado de pago no válido.",
                    "ESTADO_PAGO_INVALIDO",
                    400);
            }

            query = query.Where(
                g => g.EstadoPago == estadoNormalizado);
        }

        var guardias = await query
            .OrderByDescending(g => g.Fecha)
            .ThenBy(g => g.EsGuardiaAdicional)
            .ThenBy(g => g.UsuarioId)
            .ToListAsync(ct);

        var resultado = guardias
            .Select(g => MapearGuardiaDto(g, false))
            .ToList();

        return Ok(resultado);
    }

    // ======================================================
    // GET /api/guardias/{id}
    // CONSULTA INDIVIDUAL
    // ======================================================

    [HttpGet("{id:int}")]
    public async Task<ActionResult<GuardiaDto>>
        ObtenerPorId(
            int id,
            CancellationToken ct)
    {
        await ValidarAccesoDepartamentoSistemasAsync(ct);

        var guardia = await db.Guardias
            .AsNoTracking()
            .Include(g => g.Usuario)
  .Include(g => g.Unidad)
.Include(g => g.Ubicacion)
.Include(g => g.Departamento)
            .Include(g => g.Actividades)
                .ThenInclude(a => a.TicketRelacionado)
            .FirstOrDefaultAsync(g => g.Id == id, ct)
            ?? throw new DomainRuleException(
                "Guardia no encontrada.",
                "NO_ENCONTRADO",
                404);
        // ======================================================
        // ACTIVIDADES GENERALES VINCULADAS A LA GUARDIA
        // ======================================================

        var actividadesGenerales = await db.Actividades
            .AsNoTracking()
            .Where(a => a.GuardiaId == id)
            .Select(a => new
            {
                a.Id,
                a.Codigo,
                a.Titulo,
                a.Descripcion,
                a.FechaInicio,
                a.FechaVencimiento,
                Estado = a.EstadoActividad != null
                    ? a.EstadoActividad.Nombre
                    : "Sin estado",
                Prioridad = a.Prioridad != null
                    ? a.Prioridad.Nombre
                    : "Sin prioridad",
                a.PorcentajeAvance,
                a.EsDeGuardia,
                a.TipoJornada
            })
            .ToListAsync(ct);

        // ======================================================
        // CONVERTIR AL DTO DE ACTIVIDAD GENERAL
        // ======================================================

        var actividadesDto = actividadesGenerales
            .Select(a => new ActividadGeneralGuardiaDto(
                Id: a.Id,
                Codigo: a.Codigo,
                Titulo: a.Titulo,
                Descripcion: a.Descripcion,
                FechaInicio: a.FechaInicio,
                FechaVencimiento: a.FechaVencimiento,
                EstadoActividad: a.Estado,
                Prioridad: a.Prioridad,
                PorcentajeAvance: a.PorcentajeAvance,
                EsDeGuardia: a.EsDeGuardia,
                TipoJornada: a.TipoJornada.ToString()
            ))
            .ToList();

        // ======================================================
        // DEVOLVER DETALLE COMPLETO
        // ======================================================

        var dto = MapearGuardiaDto(
            guardia,
            incluirActividades: true);

        return Ok(dto with
        {
            ActividadesGenerales = actividadesDto
        });


    }

    //HELPER VALIDAR SOLO ADMIN Y SUPERADMIN
    private async Task<Usuario> ValidarAccesoAdministracionCortesAsync(CancellationToken ct)
    {
        var userId = currentUser.UsuarioId;
        var usuario = await db.Usuarios
            .Include(u => u.UsuarioRoles)
            .ThenInclude(ur => ur.Rol)
            .FirstOrDefaultAsync(
                u => u.Id == userId && u.Activo,
                ct
            );
        if (usuario is null)
        {
            throw new DomainRuleException(
                "Usuario no encontrado/usuario inactivo",
                "Usuario no autenticado", 401
            );
        }
        var esAdministrador = usuario.UsuarioRoles.Any(ur =>
            ur.Rol != null &&
            (
                ur.Rol.Codigo == "ADMINISTRADOR" ||
                ur.Rol.Codigo == "SUPER_ADMIN"
            )
        );
        if (!esAdministrador)
        {
            throw new DomainRuleException(
                "No tienes permisos para administrar cortes de guardia",
                "SIN_PERMISOS",
                403
            );
        }
        return usuario;
    }
    //ENDPOINT DE VISTA PREVIA
    // ======================================================
    // GET /api/guardias/cortes/preview
    // VISTA PREVIA DE CORTE DE GUARDIAS
    // ======================================================

    [HttpGet("cortes/preview")]
    public async Task<ActionResult<GuardiaCortePreviewDto>>
        ObtenerVistaPreviaCorte(
            [FromQuery] DateOnly fechaInicio,
            [FromQuery] DateOnly fechaFin,
            CancellationToken ct)
    {
        await ValidarAccesoAdministracionCortesAsync(ct);

        if (fechaInicio == default || fechaFin == default)
        {
            throw new DomainRuleException(
                "Debes proporcionar ambas fechas del periodo.",
                "FECHAS_REQUERIDAS",
                400
            );
        }

        if (fechaInicio > fechaFin)
        {
            throw new DomainRuleException(
                "La fecha inicial no puede ser posterior a la fecha final.",
                "RANGO_INVALIDO",
                400
            );
        }

        var guardias = await db.Guardias
            .AsNoTracking()
            .Where(g =>
                g.Fecha >= fechaInicio &&
                g.Fecha <= fechaFin &&
                g.Estado == "REGISTRADA" &&
                g.EstadoPago == "PENDIENTE" &&
                !db.GuardiasCorteDetalles.Any(d =>
                    d.GuardiaId == g.Id
                )
            )
            .Include(g => g.Usuario)
            .Include(g => g.Unidad)
            .Include(g => g.Ubicacion)
            .OrderBy(g => g.UsuarioId)
            .ThenBy(g => g.Fecha)
            .ToListAsync(ct);

        var colaboradores = guardias
            .GroupBy(g => g.UsuarioId)
            .Select(grupo =>
            {
                var primeraGuardia = grupo.First();

                return new GuardiaCorteColaboradorPreviewDto(
                    UsuarioId: grupo.Key,
                    UsuarioNombre:
                        primeraGuardia.Usuario?.NombreCompleto
                        ?? primeraGuardia.NombreUsuario,
                    UsuarioEmail:
                        primeraGuardia.Usuario?.Email
                        ?? string.Empty,
                    TotalGuardias: grupo.Count(),
                    MontoTotal: grupo.Sum(g => g.MontoPago),
                    Guardias: grupo.Select(g =>
new GuardiaCorteGuardiaPreviewDto(
    GuardiaId: g.Id,
    Folio: g.Folio,
    Fecha: g.Fecha,
    UnidadNombre:
        g.Unidad?.Nombre ?? "Sin unidad",
    EsGuardiaAdicional: g.EsGuardiaAdicional,
    MontoPago: g.MontoPago,
    UbicacionId: g.UbicacionId,
    UbicacionNombre: g.Ubicacion?.Nombre
)
                    ).ToList()
                );
            })
            .ToList();

        var resultado = new GuardiaCortePreviewDto(
            FechaInicio: fechaInicio,
            FechaFin: fechaFin,
            TotalGuardias: guardias.Count,
            TotalColaboradores: colaboradores.Count,
            MontoTotal: guardias.Sum(g => g.MontoPago),
            Colaboradores: colaboradores
        );

        return Ok(resultado);
    }

    // ======================================================
    // POST /api/guardias/cortes
    // GENERAR CORTE EN BORRADOR
    // Incluye automáticamente todas las guardias elegibles
    // del periodo seleccionado.
    // ======================================================

    [HttpPost("cortes")]
    public async Task<ActionResult<GuardiaCorteCreadoDto>>
        GenerarCorte(
            [FromBody] CrearGuardiaCorteDto dto,
            CancellationToken ct)
    {
        var usuario =
            await ValidarAccesoAdministracionCortesAsync(ct);

        // --------------------------------------------------
        // VALIDAR PERIODO
        // --------------------------------------------------

        if (dto.FechaInicio == default ||
            dto.FechaFin == default)
        {
            throw new DomainRuleException(
                "Debes proporcionar ambas fechas del periodo.",
                "FECHAS_REQUERIDAS",
                400);
        }

        if (dto.FechaInicio > dto.FechaFin)
        {
            throw new DomainRuleException(
                "La fecha inicial no puede ser posterior a la final.",
                "RANGO_INVALIDO",
                400);
        }

        // --------------------------------------------------
        // VALIDAR OBSERVACIONES
        // --------------------------------------------------

        var observaciones = dto.Observaciones?.Trim();

        if (observaciones?.Length > 2000)
        {
            throw new DomainRuleException(
                "Las observaciones no pueden superar los 2000 caracteres.",
                "OBSERVACIONES_INVALIDAS",
                400);
        }

        // --------------------------------------------------
        // TRANSACCIÓN
        // --------------------------------------------------

        await using var transaccion =
            await db.Database.BeginTransactionAsync(
                IsolationLevel.Serializable,
                ct);

        try
        {
            // --------------------------------------------------
            // CONSULTAR TODAS LAS GUARDIAS ELEGIBLES
            // --------------------------------------------------

            var guardias = await db.Guardias
                .AsNoTracking()
                .Where(g =>
                    g.Fecha >= dto.FechaInicio &&
                    g.Fecha <= dto.FechaFin &&
                    g.Estado == "REGISTRADA" &&
                    g.EstadoPago == "PENDIENTE" &&
                    !db.GuardiasCorteDetalles.Any(d =>
                        d.GuardiaId == g.Id
                    )
                )
                .OrderBy(g => g.UsuarioId)
                .ThenBy(g => g.Fecha)
                .ToListAsync(ct);

            // --------------------------------------------------
            // VALIDAR QUE EXISTAN GUARDIAS
            // --------------------------------------------------

            if (guardias.Count == 0)
            {
                throw new DomainRuleException(
                    "No existen guardias elegibles para generar "
                    + "un corte durante el periodo seleccionado.",
                    "SIN_GUARDIAS_DISPONIBLES",
                    400);
            }

            // --------------------------------------------------
            // GENERAR FOLIO
            // --------------------------------------------------

            var ahoraUtc = DateTime.UtcNow;

            var sufijo =
                Guid.NewGuid().ToString("N")[..12]
                    .ToUpperInvariant();

            var folio =
                $"COR-{ahoraUtc:yyyyMMdd}-{sufijo}";

            // --------------------------------------------------
            // CREAR CORTE Y DETALLES
            // --------------------------------------------------

            var corte = new GuardiaCorte
            {
                Folio = folio,
                FechaInicio = dto.FechaInicio,
                FechaFin = dto.FechaFin,

                GeneradoPorUsuarioId = usuario.Id,

                Estado = "PENDIENTE",

                FechaCreacionUtc = ahoraUtc,
                FechaEnvioUtc = null,
                DestinatariosCorreo = null,

                Observaciones = observaciones,

                Detalles = guardias.Select(g =>
                    new GuardiaCorteDetalle
                    {
                        GuardiaId = g.Id,
                        UsuarioId = g.UsuarioId,

                        MontoSolicitado = g.MontoPago,

                        EstadoPago = "PENDIENTE",
                        PagoConfirmado = false,

                        ConfirmadoPorUsuarioId = null,
                        FechaConfirmacionUtc = null
                    }
                ).ToList()
            };

            db.GuardiasCortes.Add(corte);

            await db.SaveChangesAsync(ct);

            await transaccion.CommitAsync(ct);

            // --------------------------------------------------
            // RESPUESTA
            // --------------------------------------------------

            var resultado = new GuardiaCorteCreadoDto(
                Id: corte.Id,
                Folio: corte.Folio,
                FechaInicio: corte.FechaInicio,
                FechaFin: corte.FechaFin,
                Estado: corte.Estado,
                TotalGuardias: guardias.Count,
                TotalColaboradores:
                    guardias.Select(g => g.UsuarioId).Distinct().Count(),
                MontoTotal: guardias.Sum(g => g.MontoPago),
                FechaCreacionUtc: corte.FechaCreacionUtc
            );

            return StatusCode(201, resultado);
        }
        catch (DbUpdateException ex)
            when (ex.InnerException is SqlException sql &&
                  (sql.Number == 2601 || sql.Number == 2627))
        {
            await transaccion.RollbackAsync(ct);

            throw new DomainRuleException(
                "Una o más guardias ya fueron incluidas en otro corte. "
                + "Actualiza la vista previa e inténtalo nuevamente.",
                "GUARDIAS_YA_INCLUIDAS",
                409);
        }
    }

    // ======================================================
    // GET /api/guardias/cortes
    // HISTORIAL DE CORTES
    // ======================================================

    [HttpGet("cortes")]
    public async Task<ActionResult<IReadOnlyList<GuardiaCorteHistorialDto>>>
        ListarCortes(CancellationToken ct)
    {
        await ValidarAccesoAdministracionCortesAsync(ct);

        var cortes = await db.GuardiasCortes
            .AsNoTracking()
            .OrderByDescending(c => c.FechaCreacionUtc)
            .Select(c => new GuardiaCorteHistorialDto(
                c.Id,
                c.Folio,
                c.FechaInicio,
                c.FechaFin,
                c.Estado,
                c.FechaCreacionUtc,
                c.FechaEnvioUtc,
                c.Detalles.Count(),
                c.Detalles
                    .Select(d => d.UsuarioId)
                    .Distinct()
                    .Count(),
                c.Detalles
                    .Sum(d => d.MontoSolicitado)
            ))
            .ToListAsync(ct);

        return Ok(cortes);
    }

    // ======================================================
    // GET /api/guardias/cortes/{id}
    // DETALLE DE UN CORTE
    // ======================================================

    [HttpGet("cortes/{id:int}")]
    public async Task<ActionResult<GuardiaCorteDetalleDto>>
        ObtenerDetalleCorte(int id, CancellationToken ct)
    {
        await ValidarAccesoAdministracionCortesAsync(ct);

var corte = await db.GuardiasCortes
    .AsNoTracking()
    .Include(c => c.GeneradoPorUsuario)
    .Include(c => c.Detalles)
        .ThenInclude(d => d.Usuario)
    .Include(c => c.Detalles)
        .ThenInclude(d => d.Guardia)
            .ThenInclude(g => g!.Unidad)
    .Include(c => c.Detalles)
        .ThenInclude(d => d.Guardia)
            .ThenInclude(g => g!.Ubicacion)
    .FirstOrDefaultAsync(c => c.Id == id, ct);

        if (corte is null)
            return NotFound(new
            {
                codigo = "CORTE_NO_ENCONTRADO",
                mensaje = "No se encontró el corte solicitado."
            });

        var colaboradores = corte.Detalles
            .GroupBy(d => d.UsuarioId)
            .Select(grupo =>
            {
                var detalles = grupo
                    .OrderBy(d => d.Guardia!.Fecha)
                    .ToList();

                var primerDetalle = detalles.First();

var guardias = detalles.Select(d =>
    new GuardiaCorteGuardiaDetalleDto(
        d.GuardiaId,
        d.Guardia!.Folio,
        d.Guardia.Fecha,
        d.Guardia.Unidad?.Nombre ?? "Sin unidad",
        d.Guardia.EsGuardiaAdicional,
        d.MontoSolicitado,
        d.EstadoPago,
        d.PagoConfirmado,
        d.FechaConfirmacionUtc,
        d.Guardia.UbicacionId,
        d.Guardia.Ubicacion?.Nombre
    )
).ToList();

                return new GuardiaCorteColaboradorDetalleDto(
                    grupo.Key,
                    primerDetalle.Usuario?.NombreCompleto ?? "Sin nombre",
                    primerDetalle.Usuario?.Email ?? "",
                    detalles.Count,
                    detalles.Sum(d => d.MontoSolicitado),
                    guardias
                );
            })
            .OrderBy(c => c.UsuarioNombre)
            .ToList();

        var resultado = new GuardiaCorteDetalleDto(
            corte.Id,
            corte.Folio,
            corte.FechaInicio,
            corte.FechaFin,
            corte.Estado,
            corte.FechaCreacionUtc,
            corte.FechaEnvioUtc,
            corte.DestinatariosCorreo,
            corte.Observaciones,
            corte.GeneradoPorUsuario?.NombreCompleto ?? "Sin registro",
            corte.Detalles.Count,
            colaboradores.Count,
            corte.Detalles.Sum(d => d.MontoSolicitado),
            colaboradores
        );

        return Ok(resultado);
    }


    // ======================================================
    // GET /api/guardias/cortes/{id}/pdf
    // GENERAR Y DESCARGAR PDF DEL CORTE
    // ======================================================

    [HttpGet("cortes/{id:int}/pdf")]
    public async Task<IActionResult> DescargarPdfCorte(
        int id,
        CancellationToken ct)
    {
        await ValidarAccesoAdministracionCortesAsync(ct);

        var corte = await db.GuardiasCortes
            .AsNoTracking()
            .Include(c => c.GeneradoPorUsuario)
            .Include(c => c.Detalles)
                .ThenInclude(d => d.Usuario)
            .Include(c => c.Detalles)
                .ThenInclude(d => d.Guardia)
                    .ThenInclude(g => g!.Unidad)
                    .Include(c => c.Detalles)
    .ThenInclude(d => d.Guardia)
        .ThenInclude(g => g!.Ubicacion)
            .FirstOrDefaultAsync(c => c.Id == id, ct);

        if (corte is null)
        {
            throw new DomainRuleException(
                "No se encontró el corte solicitado.",
                "CORTE_NO_ENCONTRADO",
                404);
        }
        
        var guardiasPdf = corte.Detalles
    .Select(d => new
    {
        GuardiaId = d.GuardiaId,
        Unidad = d.Guardia?.Unidad?.Nombre,
        UbicacionId = d.Guardia?.UbicacionId,
        Ubicacion = d.Guardia?.Ubicacion?.Nombre
    })
    .ToList();

Console.WriteLine("===== DIAGNÓSTICO PDF =====");

foreach (var guardia in guardiasPdf)
{
    Console.WriteLine(
        $"Guardia: {guardia.GuardiaId} | " +
        $"Unidad: {guardia.Unidad} | " +
        $"UbicacionId: {guardia.UbicacionId} | " +
        $"Ubicación: {guardia.Ubicacion}"
    );
}

Console.WriteLine("===========================");

        var pdf = cortePdf.Generar(corte);

        return File(
            pdf,
            "application/pdf",
            $"Corte-{corte.Folio}.pdf");
    }

    // ======================================================
    // POST /api/guardias/cortes/{id}/enviar-correo
    // ENVIAR SOLICITUD DE PAGO A RECURSOS HUMANOS
    // ======================================================

    [HttpPost("cortes/{id:int}/enviar-correo")]
    public async Task<IActionResult> EnviarCortePorCorreo(
        int id,
        CancellationToken ct)
    {
        await ValidarAccesoAdministracionCortesAsync(ct);

        var corte = await db.GuardiasCortes
            .Include(c => c.GeneradoPorUsuario)
            .Include(c => c.Detalles)
                .ThenInclude(d => d.Usuario)
            .Include(c => c.Detalles)
                .ThenInclude(d => d.Guardia)
                    .ThenInclude(g => g!.Unidad)
                .Include(c => c.Detalles)
    .ThenInclude(d => d.Guardia)
        .ThenInclude(g => g!.Ubicacion)
            .FirstOrDefaultAsync(c => c.Id == id, ct);

        if (corte is null)
        {
            throw new DomainRuleException(
                "No se encontró el corte solicitado.",
                "CORTE_NO_ENCONTRADO",
                404);
        }

        if (corte.FechaEnvioUtc.HasValue)
        {
            throw new DomainRuleException(
                "Este corte ya fue enviado por correo.",
                "CORTE_YA_ENVIADO",
                409);
        }

        if (corte.Detalles.Count == 0)
        {
            throw new DomainRuleException(
                "No se puede enviar un corte sin guardias.",
                "CORTE_SIN_GUARDIAS",
                400);
        }

        // Generar el documento PDF.
        
        var pdf = cortePdf.Generar(corte);

        // Enviar el correo con el documento adjunto.
        // Si MailKit falla, no se actualiza el corte.
        var destinatario = await corteEmail.EnviarAsync(
            corte,
            pdf,
            ct);

        // Registrar el envío exitoso.
        // Registrar el envío exitoso.
        var fechaSolicitudUtc = DateTime.UtcNow;

        corte.FechaEnvioUtc = fechaSolicitudUtc;
        corte.DestinatariosCorreo = destinatario;
        corte.Estado = "SOLICITADO";

        // Actualizar el estado de pago de cada guardia.
        foreach (var detalle in corte.Detalles)
        {
            detalle.EstadoPago = "SOLICITADO";

            if (detalle.Guardia is not null)
            {
                detalle.Guardia.EstadoPago = "SOLICITADO";
                detalle.Guardia.FechaSolicitudPagoUtc =
                    fechaSolicitudUtc;
            }
        }

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            mensaje = "El corte fue enviado correctamente.",
            id = corte.Id,
            folio = corte.Folio,
            estado = corte.Estado,
            fechaEnvioUtc = corte.FechaEnvioUtc,
            destinatariosCorreo = corte.DestinatariosCorreo
        });
    }

    // ======================================================
    // GET /api/guardias/mis-guardias
    // CONSULTA DEL COLABORADOR AUTENTICADO
    // ======================================================

    [HttpGet("mis-guardias")]
    public async Task<ActionResult<IReadOnlyList<GuardiaDto>>>
        MisGuardias(CancellationToken ct)
    {
        var usuario =
            await ValidarAccesoDepartamentoSistemasAsync(ct);

        var guardias = await db.Guardias
            .AsNoTracking()
.Include(g => g.Usuario)
.Include(g => g.Unidad)
.Include(g => g.Ubicacion)
.Include(g => g.Departamento)
            .Include(g => g.Actividades)
            .Where(g => g.UsuarioId == usuario.Id)
            .OrderByDescending(g => g.Fecha)
            .ToListAsync(ct);

        return Ok(
            guardias
                .Select(g => MapearGuardiaDto(g, false))
                .ToList());
    }

    // ======================================================
    // POST /api/guardias/{id}/confirmar-pago
    // EL COLABORADOR CONFIRMA QUE RECIBIÓ SU PAGO
    // ======================================================

    [HttpPost("{id:int}/confirmar-pago")]
    public async Task<IActionResult> ConfirmarPago(
        int id,
        CancellationToken ct)
    {
        // --------------------------------------------------
        // VALIDAR USUARIO AUTENTICADO
        // --------------------------------------------------

        var usuarioId = currentUser.UsuarioId
            ?? throw new DomainRuleException(
                "Sesión no válida.",
                "NO_AUTENTICADO",
                401);

        var usuarioActivo = await db.Usuarios
            .AnyAsync(
                u => u.Id == usuarioId && u.Activo,
                ct);

        if (!usuarioActivo)
        {
            throw new DomainRuleException(
                "Usuario no encontrado o inactivo.",
                "NO_AUTENTICADO",
                401);
        }

        // --------------------------------------------------
        // TRANSACCIÓN
        // --------------------------------------------------

        await using var transaccion =
            await db.Database.BeginTransactionAsync(ct);

        // --------------------------------------------------
        // BUSCAR GUARDIA DEL COLABORADOR
        // --------------------------------------------------

        var guardia = await db.Guardias
            .FirstOrDefaultAsync(
                g => g.Id == id && g.UsuarioId == usuarioId,
                ct);

        if (guardia is null)
        {
            throw new DomainRuleException(
                "No se encontró la guardia o no te pertenece.",
                "GUARDIA_NO_ENCONTRADA",
                404);
        }

        // --------------------------------------------------
        // VALIDAR ESTADO DEL PAGO
        // --------------------------------------------------

        if (guardia.EstadoPago == "PAGADO")
        {
            throw new DomainRuleException(
                "Esta guardia ya tiene el pago confirmado.",
                "PAGO_YA_CONFIRMADO",
                409);
        }

        if (guardia.EstadoPago != "SOLICITADO")
        {
            throw new DomainRuleException(
                "No puedes confirmar este pago porque todavía "
                + "no ha sido solicitado a Recursos Humanos.",
                "PAGO_NO_SOLICITADO",
                409);
        }

        // --------------------------------------------------
        // BUSCAR DETALLE DEL CORTE
        // --------------------------------------------------

        var detalle = await db.GuardiasCorteDetalles
            .FirstOrDefaultAsync(
                d => d.GuardiaId == id
                     && d.UsuarioId == usuarioId,
                ct);

        if (detalle is null)
        {
            throw new DomainRuleException(
                "No se encontró el registro de esta guardia "
                + "dentro de un corte de pago.",
                "DETALLE_CORTE_NO_ENCONTRADO",
                409);
        }

        if (detalle.PagoConfirmado
            || detalle.EstadoPago == "PAGADO")
        {
            throw new DomainRuleException(
                "Este pago ya fue confirmado anteriormente.",
                "PAGO_YA_CONFIRMADO",
                409);
        }

        if (detalle.EstadoPago != "SOLICITADO")
        {
            throw new DomainRuleException(
                "El detalle del corte todavía no está solicitado.",
                "PAGO_NO_SOLICITADO",
                409);
        }

        // --------------------------------------------------
        // CONFIRMAR RECEPCIÓN DEL PAGO
        // --------------------------------------------------

        var fechaConfirmacionUtc = DateTime.UtcNow;


        guardia.EstadoPago = "PAGADO";
        guardia.FechaConfirmacionPagoUtc =
            fechaConfirmacionUtc;

        detalle.EstadoPago = "PAGADO";
        detalle.PagoConfirmado = true;
        detalle.ConfirmadoPorUsuarioId = usuarioId;
        detalle.FechaConfirmacionUtc =
            fechaConfirmacionUtc;

        // Guardar primero la confirmación individual.
        await db.SaveChangesAsync(ct);

        // --------------------------------------------------
        // VERIFICAR SI TODAS LAS GUARDIAS DEL CORTE
        // YA FUERON CONFIRMADAS
        // --------------------------------------------------

        var quedanPagosPendientes =
            await db.GuardiasCorteDetalles
                .AnyAsync(
                    d => d.GuardiaCorteId == detalle.GuardiaCorteId
                         && (
                             d.EstadoPago != "PAGADO"
                             || !d.PagoConfirmado
                         ),
                    ct);

        // --------------------------------------------------
        // ACTUALIZAR ESTADO GENERAL DEL CORTE
        // --------------------------------------------------

        var corte = await db.GuardiasCortes
            .FirstOrDefaultAsync(
                c => c.Id == detalle.GuardiaCorteId,
                ct);

        if (corte is not null && !quedanPagosPendientes)
        {
            corte.Estado = "PAGADO";
        }

        // Guardar los cambios del corte.
        await db.SaveChangesAsync(ct);

        await transaccion.CommitAsync(ct);


        // --------------------------------------------------
        // RESPUESTA
        // --------------------------------------------------

        return Ok(new
        {
            mensaje = "Has confirmado correctamente la recepción de tu pago.",
            guardiaId = guardia.Id,
            folio = guardia.Folio,
            estadoPago = guardia.EstadoPago,
            pagoConfirmado = detalle.PagoConfirmado,
            estadoCorte = corte?.Estado,
            fechaConfirmacionUtc
        });
    }

    // ======================================================
    // POST /api/guardias
    // REGISTRO DIARIO
    // ======================================================

    [HttpPost]
    public async Task<ActionResult<GuardiaDto>>
        RegistrarGuardia(
            [FromBody] CrearGuardiaDto dto,
            CancellationToken ct)
    {
        var usuario =
            await ValidarAccesoDepartamentoSistemasAsync(ct);

        if (dto.Fecha == default)
        {
            throw new DomainRuleException(
                "Debes indicar una fecha válida.",
                "FECHA_REQUERIDA",
                400);
        }

        // --------------------------------------------------
        // VALIDAR FECHA Y DÍA FESTIVO
        // --------------------------------------------------

        var esFinDeSemana =
            dto.Fecha.DayOfWeek == DayOfWeek.Saturday
            || dto.Fecha.DayOfWeek == DayOfWeek.Sunday;

        var motivoFestivo =
            dto.MotivoDiaFestivo?.Trim();

        var motivoAdicional =
            dto.MotivoGuardiaAdicional?.Trim();

        if (!esFinDeSemana && !dto.EsDiaFestivo)
        {
            throw new DomainRuleException(
                "Las guardias de lunes a viernes requieren "
                + "marcar Día festivo.",
                "DIA_FESTIVO_REQUERIDO",
                400);
        }

        if (dto.EsDiaFestivo
            && string.IsNullOrWhiteSpace(motivoFestivo))
        {
            throw new DomainRuleException(
                "Debes proporcionar el motivo del día festivo.",
                "MOTIVO_FESTIVO_REQUERIDO",
                400);
        }

        if (dto.EsGuardiaAdicional
            && string.IsNullOrWhiteSpace(motivoAdicional))
        {
            throw new DomainRuleException(
                "Debes justificar la guardia adicional.",
                "MOTIVO_ADICIONAL_REQUERIDO",
                400);
        }

        // --------------------------------------------------
        // VALIDAR UNIDAD Y UBICACIÓN (OPCIONALES)
        // --------------------------------------------------

        int? unidadId = dto.UnidadId is > 0 ? dto.UnidadId : null;
        int? ubicacionId = dto.UbicacionId is > 0 ? dto.UbicacionId : null;

        if (unidadId.HasValue)
        {
            var unidadExiste = await db.Unidades
                .AsNoTracking()
                .AnyAsync(u => u.Id == unidadId.Value, ct);

            if (!unidadExiste)
            {
                throw new DomainRuleException(
                    "La unidad seleccionada no existe.",
                    "UNIDAD_INVALIDA",
                    400);
            }
        }

        if (ubicacionId.HasValue)
        {
            await ValidarUbicacionAsync(
                ubicacionId,
                unidadId,
                ct);
        }

        // --------------------------------------------------
        // TRANSACCIÓN Y CONTROL DE DUPLICADOS
        // --------------------------------------------------

        await using var transaccion =
            await db.Database.BeginTransactionAsync(
                IsolationLevel.Serializable,
                ct);

        try
        {
            var yaRegistrada = await db.Guardias
                .AnyAsync(
                    g => g.UsuarioId == usuario.Id
                         && g.Fecha == dto.Fecha,
                    ct);

            if (yaRegistrada)
            {
                throw new DomainRuleException(
                    "Ya tienes una guardia registrada "
                    + "para esa fecha.",
                    "GUARDIA_DUPLICADA",
                    409);
            }

            var existePrincipal = await db.Guardias
                .AnyAsync(
                    g => g.Fecha == dto.Fecha
                         && !g.EsGuardiaAdicional,
                    ct);

            if (existePrincipal
                && !dto.EsGuardiaAdicional)
            {
                throw new DomainRuleException(
                    "Ya existe una guardia principal "
                    + "en esa fecha. Debes registrarla "
                    + "como guardia adicional y justificarla.",
                    "GUARDIA_ADICIONAL_REQUERIDA",
                    409);
            }

            if (!existePrincipal
                && dto.EsGuardiaAdicional)
            {
                throw new DomainRuleException(
                    "No existe una guardia principal "
                    + "en esa fecha. Registra primero "
                    + "la guardia principal.",
                    "GUARDIA_PRINCIPAL_REQUERIDA",
                    400);
            }

            var ahoraUtc = DateTime.UtcNow;

            // Identificador único, independiente del conteo
            // para evitar duplicados bajo concurrencia.
            var sufijo =
                Guid.NewGuid().ToString("N")[..12]
                    .ToUpperInvariant();

            var folio =
                $"GUA-{dto.Fecha:yyyyMMdd}-{sufijo}";

            var guardia = new Guardia
            {
                Folio = folio,
                Titulo = dto.Titulo.Trim(),

                UsuarioId = usuario.Id,
                NombreUsuario = usuario.NombreCompleto,

                UnidadId = unidadId,
                UbicacionId = ubicacionId,
                DepartamentoId = usuario.DepartamentoId,

                Fecha = dto.Fecha,

                EsDiaFestivo = dto.EsDiaFestivo,
                MotivoDiaFestivo = dto.EsDiaFestivo
                    ? motivoFestivo
                    : null,

                EsGuardiaAdicional =
                    dto.EsGuardiaAdicional,

                MotivoGuardiaAdicional =
                    dto.EsGuardiaAdicional
                        ? motivoAdicional
                        : null,

                Estado = "REGISTRADA",
                EstadoPago = "PENDIENTE",

                MontoPago = TarifaGuardia,

                FechaCreacionUtc = ahoraUtc,

                // Columnas heredadas obligatorias.
                // No se utilizan para abrir turnos.
                FechaInicioUtc = ahoraUtc,
                FechaFinUtc = null,

                HoraInicioTurno = null,
                HoraFinTurno = null,
                ObservacionesEntrega = null,
                EsGuardiaExtraordinaria = false,

                FechaCierreUtc = null
            };

            db.Guardias.Add(guardia);

            await db.SaveChangesAsync(ct);
            await transaccion.CommitAsync(ct);

            await db.Entry(guardia)
                .Reference(g => g.Usuario)
                .LoadAsync(ct);

            if (guardia.UnidadId.HasValue)
            {
                await db.Entry(guardia)
                    .Reference(g => g.Unidad)
                    .LoadAsync(ct);
            }

            if (guardia.DepartamentoId.HasValue)
            {
                await db.Entry(guardia)
                    .Reference(g => g.Departamento)
                    .LoadAsync(ct);
            }

            if (guardia.UbicacionId.HasValue)
            {
                await db.Entry(guardia)
                    .Reference(g => g.Ubicacion)
                    .LoadAsync(ct);
            }

            var resultado =
                MapearGuardiaDto(
                    guardia,
                    incluirActividades: false);

            return CreatedAtAction(
                nameof(ObtenerPorId),
                new { id = guardia.Id },
                resultado);
        }
        catch (DbUpdateException ex)
            when (ex.InnerException is SqlException sql
                  && (sql.Number == 2601
                      || sql.Number == 2627))
        {
            await transaccion.RollbackAsync(ct);

            throw new DomainRuleException(
                "Conflicto al registrar la guardia. "
                + "Puede existir otra guardia para "
                + "esa fecha o colaborador.",
                "GUARDIA_DUPLICADA",
                409);
        }
    }

    // ======================================================
    // MAPEO DE GUARDIAS
    // ======================================================

    private static GuardiaDto MapearGuardiaDto(
        Guardia g,
        bool incluirActividades)
    {
        var diaSemana = g.Fecha.DayOfWeek switch
        {
            DayOfWeek.Monday => "Lunes",
            DayOfWeek.Tuesday => "Martes",
            DayOfWeek.Wednesday => "Miércoles",
            DayOfWeek.Thursday => "Jueves",
            DayOfWeek.Friday => "Viernes",
            DayOfWeek.Saturday => "Sábado",
            DayOfWeek.Sunday => "Domingo",
            _ => "Desconocido"
        };

        var actividades = incluirActividades
            ? g.Actividades
                .OrderBy(a => a.HoraInicio)
                .Select(MapearActividadDto)
                .ToList()
            : null;

        return new GuardiaDto(
            Id: g.Id,
            Folio: g.Folio,
            Titulo: g.Titulo,
            UsuarioId: g.UsuarioId,
            UsuarioNombre:
                g.Usuario?.NombreCompleto
                ?? g.NombreUsuario,
            UsuarioEmail:
                g.Usuario?.Email ?? string.Empty,
            UnidadId: g.UnidadId,
            UnidadNombre:
                g.Unidad?.Nombre ?? "Sin unidad",
            DepartamentoId: g.DepartamentoId,
            DepartamentoNombre:
                g.Departamento?.Nombre,
            Fecha: g.Fecha,
            DiaSemana: diaSemana,
            EsDiaFestivo: g.EsDiaFestivo,
            MotivoDiaFestivo: g.MotivoDiaFestivo,
            EsGuardiaAdicional:
                g.EsGuardiaAdicional,
            MotivoGuardiaAdicional:
                g.MotivoGuardiaAdicional,
            Estado: g.Estado,
            EstadoPago: g.EstadoPago,
            MontoPago: g.MontoPago,
            TotalActividades:
                g.Actividades.Count,
          FechaCreacionUtc:
    g.FechaCreacionUtc,
Actividades: actividades,
UbicacionId: g.UbicacionId,
UbicacionNombre: g.Ubicacion?.Nombre);
    }

    // ======================================================
    // MAPEO DE ACTIVIDADES EXISTENTES
    // Solo lectura en esta fase.
    // ======================================================

    private static GuardiaActividadDto
        MapearActividadDto(GuardiaActividad a)
    {
        return new GuardiaActividadDto(
            Id: a.Id,
            GuardiaId: a.GuardiaId,
            HoraInicio: a.HoraInicio,
            HoraFin: a.HoraFin,
            DuracionMinutos: a.DuracionMinutos,
            TipoActividad: a.TipoActividad,
            Titulo: a.Titulo,
            Descripcion: a.Descripcion,
            Solucion: a.Solucion,
            Estado: a.Estado,
            TicketRelacionadoId:
                a.TicketRelacionadoId,
            FolioTicket:
                a.TicketRelacionado?.Folio
                ?? a.FolioTicketExterno,
            RequiereSeguimientoLunes:
                a.RequiereSeguimientoLunes,
            DetalleSeguimiento:
                a.DetalleSeguimiento,
            FechaCreacionUtc:
                a.FechaCreacionUtc);
    }
}
