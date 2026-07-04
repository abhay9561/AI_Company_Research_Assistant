'use client';

import { Loader2, CheckCircle2 } from 'lucide-react';

export interface ProgressLogEntry {
  step?: string;
  message: string;
  percent?: number;
}

export default function ProgressTimeline({
  entries,
  active,
}: {
  entries: ProgressLogEntry[];
  active: boolean;
}) {
  const latest = entries[entries.length - 1];
  const percent = latest?.percent ?? 0;

  return (
    <div className="relative overflow-hidden rounded-lg border border-ink-700 bg-ink-900/80 font-mono text-[12px]">
      {active && (
        <div className="pointer-events-none absolute inset-x-0 top-0 h-8 animate-scan bg-gradient-to-b from-signal-teal/10 to-transparent" />
      )}

      <div className="h-1 w-full bg-ink-800">
        <div
          className="h-1 bg-signal-teal transition-all duration-500 ease-out"
          style={{ width: `${percent}%` }}
        />
      </div>

      <div className="max-h-56 space-y-2 overflow-y-auto p-4 dossier-scroll">
        {entries.map((e, i) => {
          const isLast = i === entries.length - 1;
          const done = !isLast || !active;
          return (
            <div key={i} className="flex items-start gap-2 animate-rise text-ink-600">
              {done ? (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-signal-teal" />
              ) : (
                <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin text-signal-amber" />
              )}
              <span className={done ? 'text-ink-600' : 'text-paper'}>{e.message}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
