using System.Threading.RateLimiting;
namespace SistemaGestionGA.API.Services;

public sealed class PartitionedRateLimiterEmail : IDisposable
{
    private readonly PartitionedRateLimiter<string> limiter = PartitionedRateLimiter.Create<string, string>(email =>
        RateLimitPartition.GetFixedWindowLimiter(email.Trim().ToUpperInvariant(), _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 3, Window = TimeSpan.FromMinutes(15), QueueLimit = 0, AutoReplenishment = true
        }));
    public RateLimitLease Acquire(string email) => limiter.AttemptAcquire(email);
    public void Dispose() => limiter.Dispose();
}
