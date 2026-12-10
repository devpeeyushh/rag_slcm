import { useEffect, useRef } from 'react';

export interface SilkCanvasProps {
  pointerRef: { current: { x: number; y: number; active: boolean } };
}

/**
 * Interactive 2D/3D-shaded silk cloth simulation rendered on HTML5 Canvas.
 * Draws layered translucent silk folds, specular crest highlights, and fine
 * warp/weft threads that billow and ripple dynamically in response to cursor motion.
 */
export function SilkCanvas({ pointerRef }: SilkCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d');
    } catch {
      ctx = null;
    }
    if (!ctx) return;

    const context = ctx;
    const prefersReducedMotion = Boolean(
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    );

    let width = 0;
    let height = 0;
    let rafId = 0;
    let time = 0;
    const smoothPointer = { x: 0.52, y: 0.45, vx: 0, vy: 0, influence: 0 };

    function resize() {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width || 520;
      height = rect.height || 780;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function computeSilkY(
      x: number,
      baseY: number,
      bandIndex: number,
      t: number,
      px: number,
      py: number,
      influence: number,
      velX: number,
      velY: number,
    ): number {
      const freqA = 0.0044 + bandIndex * 0.00022;
      const freqB = 0.0023 - bandIndex * 0.00006;
      const waveA = Math.sin(x * freqA + t * 0.85 + bandIndex * 0.45) * 34;
      const waveB = Math.cos(x * freqB - t * 0.55 + bandIndex * 0.7) * 24;
      const fold = Math.sin(x * 0.0085 + bandIndex * 0.9 - t * 0.4) * 11;

      const dx = x - px;
      const dy = baseY - py;
      const dist = Math.hypot(dx, dy);
      const radius = 290;

      let cursorDeform = 0;
      if (dist < radius && influence > 0.01) {
        const falloff = Math.pow(Math.cos((dist / radius) * (Math.PI / 2)), 1.6);
        const ripple = Math.sin(dist * 0.045 - t * 4.5) * 18;
        const dragPush = (py - baseY) * 0.38 + velY * 18 + Math.sin(dx * 0.015) * velX * 14;
        cursorDeform = (dragPush + ripple) * falloff * influence;
      }

      return baseY + waveA + waveB + fold + cursorDeform;
    }

    function drawFrame(t: number) {
      context.clearRect(0, 0, width, height);

      const target = pointerRef.current;
      const prevX = smoothPointer.x;
      const prevY = smoothPointer.y;
      smoothPointer.x += (target.x - smoothPointer.x) * 0.1;
      smoothPointer.y += (target.y - smoothPointer.y) * 0.1;
      smoothPointer.vx = smoothPointer.x - prevX;
      smoothPointer.vy = smoothPointer.y - prevY;
      smoothPointer.influence +=
        ((target.active ? 1 : 0) - smoothPointer.influence) * 0.08;

      const px = smoothPointer.x * width;
      const py = smoothPointer.y * height;

      const bandCount = 24;
      const step = 16;

      // 1. Shaded translucent silk folds (gives cloth volume & sheen)
      for (let b = 0; b < bandCount; b += 1) {
        const ratio = (b - 1) / (bandCount - 3);
        const baseY = ratio * height;
        const nextBaseY = ((b + 0.85) / (bandCount - 3)) * height;

        context.beginPath();
        for (let x = -step; x <= width + step; x += step) {
          const y = computeSilkY(
            x,
            baseY,
            b,
            t,
            px,
            py,
            smoothPointer.influence,
            smoothPointer.vx,
            smoothPointer.vy,
          );
          if (x <= -step) context.moveTo(x, y);
          else context.lineTo(x, y);
        }

        for (let x = width + step; x >= -step; x -= step) {
          const yBottom = computeSilkY(
            x,
            nextBaseY,
            b + 1,
            t,
            px,
            py,
            smoothPointer.influence,
            smoothPointer.vx,
            smoothPointer.vy,
          );
          context.lineTo(x, yBottom);
        }
        context.closePath();

        // Alternate subtle luminous ivory, pine, and warm archival shadow folds
        const shadeWave = Math.sin(b * 0.6 + t * 0.5);
        if (b % 5 === 2) {
          context.fillStyle = `rgba(22, 78, 71, ${(0.055 + Math.abs(shadeWave) * 0.035).toFixed(3)})`;
        } else if (b % 4 === 0) {
          context.fillStyle = `rgba(255, 255, 255, ${(0.38 + Math.abs(shadeWave) * 0.22).toFixed(3)})`;
        } else {
          context.fillStyle = `rgba(218, 211, 196, ${(0.22 + Math.abs(shadeWave) * 0.14).toFixed(3)})`;
        }
        context.fill();

        // Specular thread crest along each fold edge
        context.beginPath();
        for (let x = -step; x <= width + step; x += step) {
          const y = computeSilkY(
            x,
            baseY,
            b,
            t,
            px,
            py,
            smoothPointer.influence,
            smoothPointer.vx,
            smoothPointer.vy,
          );
          if (x <= -step) context.moveTo(x, y);
          else context.lineTo(x, y);
        }
        context.strokeStyle =
          b % 6 === 2
            ? 'rgba(22, 78, 71, 0.28)'
            : b % 7 === 4
              ? 'rgba(135, 85, 16, 0.22)'
              : 'rgba(255, 255, 255, 0.72)';
        context.lineWidth = b % 3 === 0 ? 1.6 : 1;
        context.stroke();
      }

      // 2. Subtle cursor specular bloom across the silk weave
      if (smoothPointer.influence > 0.05) {
        const grad = context.createRadialGradient(px, py, 10, px, py, 240);
        grad.addColorStop(
          0,
          `rgba(255, 255, 255, ${(0.34 * smoothPointer.influence).toFixed(3)})`,
        );
        grad.addColorStop(
          0.55,
          `rgba(22, 78, 71, ${(0.08 * smoothPointer.influence).toFixed(3)})`,
        );
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        context.fillStyle = grad;
        context.fillRect(0, 0, width, height);
      }
    }

    resize();
    drawFrame(0);

    if (prefersReducedMotion) {
      return;
    }

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => resize())
        : null;
    resizeObserver?.observe(canvas);

    function animate() {
      if (document.visibilityState !== 'hidden') {
        time += 0.018;
        drawFrame(time);
      }
      rafId = window.requestAnimationFrame(animate);
    }

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
    };
  }, [pointerRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
