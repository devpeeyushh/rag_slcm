import {
  useCallback,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react';

export interface FollowTextProps {
  text: string;
  className?: string;
}

interface CharMotion {
  dx: number;
  dy: number;
  scale: number;
  rotate: number;
  intensity: number;
}

const REST_MOTION: CharMotion = {
  dx: 0,
  dy: 0,
  scale: 1,
  rotate: 0,
  intensity: 0,
};

/**
 * Interactive kinetic headline: measures cursor distance to every character
 * and applies smooth magnetic lift, tilt, scale, and Oxford pine chromatic shift
 * while keeping an intact accessible string for assistive technologies.
 */
export function FollowText({ text, className = '' }: FollowTextProps) {
  const containerRef = useRef<HTMLSpanElement>(null);
  const charRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const [motions, setMotions] = useState<CharMotion[]>(() =>
    Array.from(text, () => REST_MOTION),
  );

  const chars = Array.from(text);

  const handlePointerMove = useCallback(
    (event: PointerEvent<HTMLSpanElement>) => {
      if (event.pointerType === 'touch') return;
      if (
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ) {
        return;
      }

      const px = event.clientX;
      const py = event.clientY;
      const influenceRadius = 150;

      const nextMotions = chars.map((_, index) => {
        const el = charRefs.current[index];
        if (!el) return REST_MOTION;
        const rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;

        const deltaX = cx - px;
        const deltaY = cy - py;
        const dist = Math.hypot(deltaX, deltaY);

        if (dist > influenceRadius) {
          return REST_MOTION;
        }

        const strength = Math.pow(1 - dist / influenceRadius, 1.5);
        return {
          dx: (deltaX / Math.max(dist, 12)) * strength * 4.5,
          dy: -strength * 11,
          scale: 1 + strength * 0.18,
          rotate: (deltaX / influenceRadius) * strength * 12,
          intensity: strength,
        };
      });

      setMotions(nextMotions);
    },
    [chars],
  );

  const handlePointerLeave = useCallback(() => {
    setMotions(Array.from(text, () => REST_MOTION));
  }, [text]);

  return (
    <span
      ref={containerRef}
      aria-label={text}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`inline-block cursor-default select-none ${className}`}
    >
      <span aria-hidden="true" className="inline">
        {chars.map((char, index) => {
          const motion = motions[index] ?? REST_MOTION;
          const isActive = motion.intensity > 0.2;

          const style: CSSProperties = {
            transform: `translate3d(${motion.dx.toFixed(1)}px, ${motion.dy.toFixed(1)}px, 0) scale(${motion.scale.toFixed(3)}) rotate(${motion.rotate.toFixed(1)}deg)`,
            transition:
              'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), color 220ms ease',
          };

          return (
            <span
              key={`${index}-${char}`}
              ref={(el) => {
                charRefs.current[index] = el;
              }}
              style={style}
              className={[
                'inline-block will-change-transform motion-reduce:!transform-none',
                char === ' ' ? 'w-[0.26em]' : '',
                isActive ? 'text-accent' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {char === ' ' ? '\u00A0' : char}
            </span>
          );
        })}
      </span>
    </span>
  );
}
