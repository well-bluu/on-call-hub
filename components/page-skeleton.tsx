function Block({ className = "" }: { className?: string }) {
  return (
    <div
      className={`rounded-xl border border-[#E5E5E5] bg-[#F5F5F5] motion-safe:animate-pulse ${className}`}
    />
  );
}

export function PageSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="space-y-6">
      <Block className="h-40" />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_260px]">
        <div className="space-y-6">
          <Block className="h-48" />
          <Block className="h-64" />
        </div>
        <Block className="h-80" />
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
