
using System.Globalization;
using PdfSharp.Drawing;
using PdfSharp.Pdf;
using SistemaGestionGA.Domain.Entities;
using Microsoft.AspNetCore.Hosting;
using System.IO;

namespace SistemaGestionGA.API.Services;


public interface IGuardiaCortePdfService
{
    byte[] Generar(GuardiaCorte corte);
}

public sealed class GuardiaCortePdfService : IGuardiaCortePdfService
{
    private static readonly CultureInfo Cultura =
        CultureInfo.GetCultureInfo("es-MX");

    private const double Margen = 40;
    private const double AnchoPagina = 595;
    private const double AltoPagina = 842;
    private const double LimiteInferior = 785;

    private readonly IWebHostEnvironment _environment;
public GuardiaCortePdfService(IWebHostEnvironment environment)
{
    _environment = environment;
    
}

    public byte[] Generar(GuardiaCorte corte)
    {
        ArgumentNullException.ThrowIfNull(corte);

        if (corte.Detalles.Count == 0)
            throw new InvalidOperationException(
                "No se puede generar un PDF para un corte sin guardias.");

        using var documento = new PdfDocument();

        documento.Info.Subject = "Solicitud de pago de guardias";
        documento.Info.Author = "Sistema de Gestión GA";

        var titulo = new XFont("Arial", 18, XFontStyleEx.Bold);
        var subtitulo = new XFont("Arial", 10, XFontStyleEx.Regular);
        var negrita = new XFont("Arial", 10, XFontStyleEx.Bold);
        var normal = new XFont("Arial", 9, XFontStyleEx.Regular);
        var pequena = new XFont("Arial", 8, XFontStyleEx.Regular);

        PdfPage pagina = documento.AddPage();
        pagina.Size = PdfSharp.PageSize.A4;

        XGraphics gfx = XGraphics.FromPdfPage(pagina);
        double y = 40;

       // ======================================================
// LOGO CORPORATIVO
// ======================================================

string rutaLogo = Path.Combine(
    _environment.ContentRootPath,
    "..",
    "..",
    "frontend",
    "src",
    "img",
    "logo-doc.png"
);

if (!File.Exists(rutaLogo))
{
    throw new FileNotFoundException(
        "No se encontró el logo corporativo.",
        rutaLogo
    );
}

using (XImage logo = XImage.FromFile(rutaLogo))
{
    gfx.DrawImage(
        logo,
        Margen,
        y - 15,
        85,
        45
    );
}

        void NuevaPagina()
        {
            gfx.Dispose();

            pagina = documento.AddPage();
            pagina.Size = PdfSharp.PageSize.A4;
            gfx = XGraphics.FromPdfPage(pagina);

            y = 40;

            gfx.DrawString(
                $"CORTE DE GUARDIAS",
                negrita,
                XBrushes.Black,
                Margen,
                y);

            y += 25;
        }

        void VerificarEspacio(double espacio)
        {
            if (y + espacio > LimiteInferior)
                NuevaPagina();
        }

        void Texto(string texto, XFont fuente, double separacion = 16)
        {
            VerificarEspacio(separacion);

            gfx.DrawString(
                texto,
                fuente,
                XBrushes.Black,
                Margen,
                y);

            y += separacion;
        }

        void Linea()
        {
            gfx.DrawLine(
                new XPen(XColors.LightGray, 0.7),
                Margen,
                y,
                AnchoPagina - Margen,
                y);

            y += 12;
        }

       gfx.DrawString(
    "GRUPO ANDERSON'S",
    negrita,
    XBrushes.DarkSlateBlue,
    Margen + 100,
    y + 5
);

gfx.DrawString(
    "SOLICITUD DE PAGO DE GUARDIAS",
    titulo,
    XBrushes.DarkSlateBlue,
    Margen + 100,
    y + 27
);

y += 65;

        Texto(
            $"Periodo: {corte.FechaInicio:dd/MM/yyyy} al {corte.FechaFin:dd/MM/yyyy}",
            normal);

        Texto($"Estado: {corte.Estado}", normal);

        Texto(
            $"Generado por: {corte.GeneradoPorUsuario?.NombreCompleto ?? "Sin registro"}",
            normal);

        Texto(
            $"Fecha de generación: {corte.FechaCreacionUtc:dd/MM/yyyy HH:mm} UTC",
            normal);

        if (!string.IsNullOrWhiteSpace(corte.Observaciones))
        {
            Texto("Observaciones:", negrita);

            foreach (var linea in corte.Observaciones.Split(
                '\n',
                StringSplitOptions.RemoveEmptyEntries))
            {
                Texto(linea.Trim(), pequena, 13);
            }
        }

        y += 5;
        Linea();

        // RESUMEN GENERAL
        Texto("RESUMEN GENERAL", negrita);

        var totalGuardias = corte.Detalles.Count;
        var totalColaboradores = corte.Detalles
            .Select(d => d.UsuarioId)
            .Distinct()
            .Count();

        var montoTotal = corte.Detalles
            .Sum(d => d.MontoSolicitado);

        Texto($"Total de guardias: {totalGuardias}", normal);
        Texto($"Total de colaboradores: {totalColaboradores}", normal);
        Texto($"Monto total: {montoTotal.ToString("C2", Cultura)}", negrita);

        y += 5;
        Linea();

        // DESGLOSE POR COLABORADOR
        Texto("DESGLOSE POR COLABORADOR", negrita);

        var colaboradores = corte.Detalles
            .GroupBy(d => d.UsuarioId)
            .OrderBy(g =>
                g.First().Usuario?.NombreCompleto ?? string.Empty);

        foreach (var grupo in colaboradores)
        {
            var detalles = grupo
                .OrderBy(d => d.Guardia?.Fecha)
                .ToList();

            var primero = detalles.First();

            var nombre =
                primero.Usuario?.NombreCompleto
                ?? primero.Guardia?.NombreUsuario
                ?? "Sin nombre";

            var correo =
                primero.Usuario?.Email ?? string.Empty;

            var subtotal = detalles.Sum(d => d.MontoSolicitado);

            VerificarEspacio(65);

            y += 5;

            Texto(nombre, negrita);
            Texto($"Correo: {correo}", pequena);
            Texto($"Guardias: {detalles.Count}", pequena);
            Texto($"Subtotal: {subtotal.ToString("C2", Cultura)}", negrita);

            VerificarEspacio(25);

            // Encabezados de tabla
            gfx.DrawString("Fecha", pequena, XBrushes.DarkSlateBlue, 42, y);
            gfx.DrawString("Unidad", pequena, XBrushes.DarkSlateBlue, 225, y);
            gfx.DrawString("Tipo", pequena, XBrushes.DarkSlateBlue, 345, y);
            gfx.DrawString("Importe", pequena, XBrushes.DarkSlateBlue, 415, y);
            y += 15;

            gfx.DrawLine(
                XPens.LightGray,
                Margen,
                y,
                AnchoPagina - Margen,
                y);

            y += 13;

            foreach (var detalle in detalles)
            {
                VerificarEspacio(20);

                var guardia = detalle.Guardia;

                if (guardia is null)
                {
                    Texto(
                        $"Guardia {detalle.GuardiaId}: registro no disponible",
                        pequena,
                        14);

                    continue;
                }

                gfx.DrawString(
                    guardia.Fecha.ToString("dd/MM/yyyy"),
                    pequena,
                    XBrushes.Black,
                    42,
                    y);

                gfx.DrawString(
                    guardia.Unidad?.Nombre ?? "Sin unidad",
                    pequena,
                    XBrushes.Black,
                    225,
                    y);

                gfx.DrawString(
                    guardia.EsGuardiaAdicional ? "Adicional" : "Principal",
                    pequena,
                    XBrushes.Black,
                    345,
                    y);

                gfx.DrawString(
                    detalle.MontoSolicitado.ToString("C2", Cultura),
                    pequena,
                    XBrushes.Black,
                    415,
                    y);


                y += 17;
            }

            y += 8;
            Linea();
        }

        // PIE
        VerificarEspacio(35);

        gfx.DrawString(
            "Documento generado por el Sistema de Gestión GA.",
            pequena,
            XBrushes.Gray,
            Margen,
            AltoPagina - 30);

        gfx.Dispose();

        using var stream = new MemoryStream();
        documento.Save(stream);

        return stream.ToArray();
    }
}
