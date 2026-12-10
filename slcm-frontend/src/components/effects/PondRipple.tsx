import type { RippleInstance } from './usePondRipple';

export function PondRippleOverlay({
  ripples,
  onDone,
  tone = 'accent',
}: {
  ripples: RippleInstance[];
  onDone: (id: number) => void;
  tone?: 'light' | 'accent';
}) {
  if (ripples.length === 0) return null;

  const wave1 =
    tone === 'light'
      ? 'border-2 border-white/80 bg-[radial-gradient(circle,transparent_45%,rgba(255,255,255,0.34)_72%,transparent_100%)] shadow-[0_0_14px_rgba(255,255,255,0.45)]'
      : 'border-2 border-accent/55 bg-[radial-gradient(circle,transparent_45%,rgba(22,78,71,0.16)_72%,transparent_100%)] shadow-[0_0_16px_rgba(22,78,71,0.2)]';
  const wave2 =
    tone === 'light'
      ? 'border border-white/55 bg-[radial-gradient(circle,transparent_58%,rgba(255,255,255,0.2)_82%,transparent_100%)]'
      : 'border border-accent/35 bg-[radial-gradient(circle,transparent_58%,rgba(22,78,71,0.1)_82%,transparent_100%)]';
  const wave3 =
    tone === 'light' ? 'border border-white/30' : 'border border-accent/20';

  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
    >
      {ripples.map((ripple) => (
        <span key={ripple.id}>
          <span
            style={{
              left: ripple.x,
              top: ripple.y,
              width: ripple.size,
              height: ripple.size,
            }}
            className={`slcm-pond-wave-1 absolute rounded-full ${wave1}`}
          />
          <span
            style={{
              left: ripple.x,
              top: ripple.y,
              width: ripple.size,
              height: ripple.size,
            }}
            className={`slcm-pond-wave-2 absolute rounded-full ${wave2}`}
          />
          <span
            onAnimationEnd={() => onDone(ripple.id)}
            style={{
              left: ripple.x,
              top: ripple.y,
              width: ripple.size,
              height: ripple.size,
            }}
            className={`slcm-pond-wave-3 absolute rounded-full ${wave3}`}
          />
        </span>
      ))}
    </span>
  );
}
