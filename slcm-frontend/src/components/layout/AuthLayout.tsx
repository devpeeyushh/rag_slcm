import { useRef, type PointerEvent, type ReactNode } from 'react';
import { SilkCanvas } from '@/components/effects';
import { BrandMark } from './BrandMark';

export function AuthLayout({ children }: { children: ReactNode }) {
  const pointerRef = useRef({ x: 0.5, y: 0.48, active: false });

  function handlePointerMove(event: PointerEvent<HTMLElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointerRef.current = {
      x: (event.clientX - rect.left) / rect.width,
      y: (event.clientY - rect.top) / rect.height,
      active: true,
    };
  }

  function handlePointerLeave() {
    pointerRef.current = { ...pointerRef.current, active: false };
  }

  return (
    <div className="grid min-h-[100dvh] bg-canvas text-ink-primary lg:grid-cols-12">
      {/* Left editorial institution panel with interactive shaded Silk Cloth canvas */}
      <aside
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="relative hidden flex-col justify-between overflow-hidden border-e border-border-hairline bg-[#eae5d9] p-10 lg:col-span-5 lg:flex xl:p-14"
      >
        <SilkCanvas pointerRef={pointerRef} />

        <div className="relative z-10">
          <BrandMark to="/dashboard" subtitle="Manipal Institute of Technology" />
        </div>

        <div className="relative z-10 max-w-md space-y-6 rounded-[var(--radius-lg)] border border-white/60 bg-white/55 p-7 shadow-[var(--shadow-sm)] backdrop-blur-md">
          <p className="font-mono text-xs font-medium uppercase tracking-[0.1em] text-accent">
            Academic Governance Portal
          </p>
          <h1 className="font-serif text-3xl font-medium leading-tight tracking-[-0.02em] text-ink-primary xl:text-4xl">
            Clarity across student life cycle records and college policy.
          </h1>
          <p className="text-sm leading-relaxed text-ink-secondary">
            Verify attendance ordinances, examination calendars, and institutional
            regulations with direct source provenance.
          </p>

          <dl className="grid grid-cols-2 gap-6 border-t border-border-hairline/80 pt-5 text-sm">
            <div>
              <dt className="font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-ink-muted">
                Evidence Modes
              </dt>
              <dd className="mt-1 font-medium text-ink-primary">
                Answered · Conflict · Gap
              </dd>
            </div>
            <div>
              <dt className="font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-ink-muted">
                Corpus Control
              </dt>
              <dd className="mt-1 font-medium text-ink-primary">
                Versioned &amp; Auditable
              </dd>
            </div>
          </dl>
        </div>

        <p className="relative z-10 text-xs font-medium text-ink-secondary">
          Student Life Cycle Management · Manipal Institute of Technology
        </p>
      </aside>

      {/* Right form viewport */}
      <main className="flex flex-col justify-center px-4 py-10 sm:px-8 lg:col-span-7 lg:px-14">
        <div className="mx-auto w-full max-w-[26rem]">
          <div className="mb-8 lg:hidden">
            <BrandMark to="/dashboard" subtitle="Manipal Institute of Technology" />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
