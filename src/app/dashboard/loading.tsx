export default function DashboardLoading() {
  return (
    <div
      className="min-h-[70svh] w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6"
      role="status"
      aria-busy="true"
      aria-label="Loading dashboard"
    >
      <div className="space-y-2.5">
        <div className="h-4 w-28 rounded-full bg-[var(--ovs-ink)]/10 motion-safe:animate-pulse" />
        <div className="h-9 w-64 max-w-full rounded-xl bg-[var(--ovs-ink)]/10 motion-safe:animate-pulse" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-24 rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-5 flex flex-col justify-between"
          >
            <div className="h-3 w-20 rounded bg-[var(--ovs-ink)]/10 motion-safe:animate-pulse" />
            <div className="h-7 w-16 rounded-md bg-[var(--ovs-ink)]/10 motion-safe:animate-pulse" />
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] overflow-hidden">
        <div className="h-14 border-b border-[var(--ovs-line)] px-5 flex items-center justify-between gap-4">
          <div className="h-8 w-56 max-w-full rounded-full bg-[var(--ovs-ink)]/10 motion-safe:animate-pulse" />
          <div className="h-8 w-24 rounded-full bg-[var(--ovs-ink)]/10 motion-safe:animate-pulse" />
        </div>
        <div className="divide-y divide-[var(--ovs-line)]">
          {[0, 1, 2, 3, 4].map((row) => (
            <div key={row} className="px-5 py-4 flex items-center justify-between gap-4">
              <div className="space-y-2 min-w-0 flex-1">
                <div className="h-4 w-36 rounded bg-[var(--ovs-ink)]/10 motion-safe:animate-pulse" />
                <div className="h-3 w-72 max-w-full rounded bg-[var(--ovs-ink)]/8 motion-safe:animate-pulse" />
              </div>
              <div className="h-8 w-20 rounded-full bg-[var(--ovs-ink)]/10 motion-safe:animate-pulse shrink-0" />
            </div>
          ))}
        </div>
      </div>
      <span className="sr-only">Loading your links dashboard...</span>
    </div>
  );
}
