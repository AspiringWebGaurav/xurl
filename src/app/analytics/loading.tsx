export default function AnalyticsLoading() {
  return (
    <div
      className="min-h-[70svh] w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6"
      role="status"
      aria-busy="true"
      aria-label="Loading analytics"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2.5">
          <div className="h-4 w-24 rounded-full bg-[var(--ovs-ink)]/10 motion-safe:animate-pulse" />
          <div className="h-9 w-56 max-w-full rounded-xl bg-[var(--ovs-ink)]/10 motion-safe:animate-pulse" />
        </div>
        <div className="h-9 w-36 rounded-full bg-[var(--ovs-ink)]/10 motion-safe:animate-pulse" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-24 rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-5 flex flex-col justify-between"
          >
            <div className="h-3 w-20 rounded bg-[var(--ovs-ink)]/10 motion-safe:animate-pulse" />
            <div className="h-7 w-24 rounded-md bg-[var(--ovs-ink)]/10 motion-safe:animate-pulse" />
          </div>
        ))}
      </div>

      <div className="h-72 rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-6 flex flex-col justify-end gap-3">
        <div className="h-4 w-40 rounded bg-[var(--ovs-ink)]/10 motion-safe:animate-pulse mb-auto" />
        <div className="flex items-end gap-2 sm:gap-3 h-44">
          {[35, 62, 48, 84, 58, 92, 70, 52, 78, 64, 88, 72].map((pct, i) => (
            <div
              key={i}
              style={{ height: `${pct}%` }}
              className="flex-1 rounded-t-md bg-[var(--ovs-ink)]/10 motion-safe:animate-pulse"
            />
          ))}
        </div>
      </div>
      <span className="sr-only">Loading analytics overview...</span>
    </div>
  );
}
