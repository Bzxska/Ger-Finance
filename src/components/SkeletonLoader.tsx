export function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-label="Loading workspace data">
      <div className="flex items-center justify-between">
        <div className="h-8 w-48 rounded-xl bg-[var(--ger-surface)] border border-[var(--ger-border)]" />
        <div className="h-9 w-44 rounded-xl bg-[var(--ger-surface)] border border-[var(--ger-border)]" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5 space-y-3"
          >
            <div className="h-3.5 w-24 rounded bg-[var(--ger-hover)]" />
            <div className="h-8 w-36 rounded bg-[var(--ger-hover)]" />
            <div className="h-3 w-28 rounded bg-[var(--ger-hover)]/70" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6 rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-6 h-80">
          <div className="h-4 w-44 rounded bg-[var(--ger-hover)]" />
          <div className="mt-6 h-56 rounded-xl bg-[var(--ger-recessed)]" />
        </div>
        <div className="lg:col-span-6 rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-6 h-80">
          <div className="h-4 w-40 rounded bg-[var(--ger-hover)]" />
          <div className="mt-6 h-56 rounded-xl bg-[var(--ger-recessed)]" />
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-6 space-y-3">
        <div className="h-4 w-40 rounded bg-[var(--ger-hover)]" />
        {[0, 1, 2, 3, 4].map((row) => (
          <div key={row} className="h-11 rounded-xl bg-[var(--ger-recessed)]" />
        ))}
      </div>
    </div>
  );
}
