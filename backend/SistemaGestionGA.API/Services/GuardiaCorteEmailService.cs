using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.Extensions.Configuration;
using MimeKit;
using SistemaGestionGA.Domain.Entities;

namespace SistemaGestionGA.API.Services;

public class GuardiaCorteEmailService
    : IGuardiaCorteEmailService
{
    private readonly IConfiguration _configuration;

    public GuardiaCorteEmailService(
        IConfiguration configuration)
    {
        _configuration = configuration;
    }

    public async Task<string> EnviarAsync(
        GuardiaCorte corte,
        byte[] pdf,
        CancellationToken ct)
    {
        var host = _configuration["Smtp:Host"];
        var port = _configuration.GetValue<int>("Smtp:Port");
        var username = _configuration["Smtp:Username"];
        var password = _configuration["Smtp:Password"];
        var from = _configuration["Smtp:From"];

        var destinatario =
            _configuration["GuardiasCortes:CorreoDestino"];

        var enableSsl =
            _configuration.GetValue<bool>("Smtp:EnableSsl");

        if (string.IsNullOrWhiteSpace(host) ||
            port <= 0 ||
            string.IsNullOrWhiteSpace(username) ||
            string.IsNullOrWhiteSpace(password) ||
            string.IsNullOrWhiteSpace(from) ||
            string.IsNullOrWhiteSpace(destinatario))
        {
            throw new InvalidOperationException(
                "La configuración SMTP o el destinatario "
                + "de los cortes de guardia está incompleta.");
        }

        var mensaje = new MimeMessage();

        mensaje.From.Add(
            MailboxAddress.Parse(from));

        mensaje.To.Add(
            MailboxAddress.Parse(destinatario));

        mensaje.Subject =
            $"Solicitud de pago de guardias - {corte.Folio}";

        var totalGuardias = corte.Detalles.Count;

        var totalColaboradores = corte.Detalles
            .Select(d => d.UsuarioId)
            .Distinct()
            .Count();

        var montoTotal = corte.Detalles
            .Sum(d => d.MontoSolicitado);

        var cuerpo = new BodyBuilder
        {
            TextBody =
                "Buen día, Recursos Humanos.\n\n" +
                "Se adjunta la solicitud de pago de guardias " +
                "correspondiente al siguiente periodo:\n\n" +
                $"Periodo: {corte.FechaInicio:dd/MM/yyyy} " +
                $"al {corte.FechaFin:dd/MM/yyyy}\n" +
                $"Total de guardias: {totalGuardias}\n" +
                $"Colaboradores: {totalColaboradores}\n" +
                $"Importe total: {montoTotal:C2}\n\n" +
                "Se adjunta el documento PDF con el desglose " +
                "por colaborador y sus respectivas guardias.\n\n" +
                "Saludos.\n" +
                "Sistema de Gestión GA"
        };

        cuerpo.Attachments.Add(
            $"Corte-{corte.Folio}.pdf",
            pdf,
            ContentType.Parse("application/pdf"));

        mensaje.Body = cuerpo.ToMessageBody();

        var socketOptions = enableSsl
            ? (port == 465
                ? SecureSocketOptions.SslOnConnect
                : SecureSocketOptions.StartTls)
            : SecureSocketOptions.None;

        using var cliente = new SmtpClient();

        await cliente.ConnectAsync(
            host,
            port,
            socketOptions,
            ct);

        await cliente.AuthenticateAsync(
            username,
            password,
            ct);

        await cliente.SendAsync(
            mensaje,
            ct);

        await cliente.DisconnectAsync(
            true,
            ct);

        return destinatario;
    }
}