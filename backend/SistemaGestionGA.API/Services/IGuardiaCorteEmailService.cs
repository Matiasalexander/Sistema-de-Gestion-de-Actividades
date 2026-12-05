using System.Threading;
using System.Threading.Tasks;
using SistemaGestionGA.Domain.Entities;
namespace SistemaGestionGA.API.Services;
public interface IGuardiaCorteEmailService
{
    Task<string> EnviarAsync(
        GuardiaCorte corte,
        byte[] pdf,
        CancellationToken ct
    );
}