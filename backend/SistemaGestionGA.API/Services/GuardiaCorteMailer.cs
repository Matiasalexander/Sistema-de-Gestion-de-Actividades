
using System.Net;
using System.Net.Mail;
using Microsoft.Extensions.Configuration;

namespace SistemaGestionGA.API.Services;

public interface IGuardiaCorteMailer
{
    Task<string> EnviarAsync(
        byte[] pdf,
        string folio,
        CancellationToken ct);
}

public sealed class GuardiaCorteMailer(IConfiguration config)
    : IGuardiaCorteMailer
{
    public async Task<string> EnviarAsync(
        byte[] pdf,
        string folio,
        CancellationToken ct)
    {
        if (pdf == null || pdf.Length == 0)
            throw new ArgumentException("El PDF está vacío.", nameof(pdf));

        var host = config["Smtp:Host"];
        var from = config["Smtp:From"];
        var destino = config["GuardiasCortes:CorreoDestino"];

        if (string.IsNullOrWhiteSpace(host) ||
            string.IsNullOrWhiteSpace(from))
        {
            throw new InvalidOperationException(
                "Configurar Smtp:Host y Smtp:From.");
        }

        if (string.IsNullOrWhiteSpace(destino))
        {
            throw new InvalidOperationException(
                "Configurar GuardiasCortes:CorreoDestino.");
        }

        using var mail = new MailMessage
        {
            From = new MailAddress(from),
            Subject = $"Corte de guardias - {folio}",
            Body =
                $"Se adjunta el corte de guardias {folio} " +
                "en formato PDF.\n\n" +
                "Sistema de Gestión GA.",
            IsBodyHtml = false
        };

        mail.To.Add(new MailAddress(destino));

        using var pdfStream = new MemoryStream(pdf);

        mail.Attachments.Add(
            new Attachment(
                pdfStream,
                $"Corte-{folio}.pdf",
                "application/pdf"));

        using var client = new SmtpClient(
            host,
            config.GetValue("Smtp:Port", 587))
        {
            EnableSsl = config.GetValue("Smtp:EnableSsl", true),
            DeliveryMethod = SmtpDeliveryMethod.Network,
            UseDefaultCredentials = false
        };

        var user = config["Smtp:Username"];

        if (!string.IsNullOrWhiteSpace(user))
        {
            client.Credentials = new NetworkCredential(
                user,
                config["Smtp:Password"]);
        }

        ct.ThrowIfCancellationRequested();

        await client.SendMailAsync(mail);

        return destino;
    }
}
