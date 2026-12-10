import { useCallback, useState, type PointerEvent } from 'react';

export interface RippleInstance {
  id: number;
  x: number;
  y: number;
  size: number;
}

export function usePondRipple() {
  const [ripples, setRipples] = useState<RippleInstance[]>([]);

  const triggerRipple = useCallback((event: PointerEvent<HTMLElement>) => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const x =
      event.clientX === 0 && event.clientY === 0
        ? rect.width / 2
        : event.clientX - rect.left;
    const y =
      event.clientX === 0 && event.clientY === 0
        ? rect.height / 2
        : event.clientY - rect.top;
    const size = Math.max(rect.width, rect.height);
    const id = Date.now() + Math.random();

    setRipples((prev) => [...prev.slice(-2), { id, x, y, size }]);
  }, []);

  const clearRipple = useCallback((id: number) => {
    setRipples((prev) => prev.filter((item) => item.id !== id));
  }, []);

  return { ripples, triggerRipple, clearRipple };
}

