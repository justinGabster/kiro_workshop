export default function Loading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-live="polite">
      <p className="sr-only">Loading…</p>
      {[0, 1, 2].map((i) => (
        <div key={i} className="card bg-white p-5 space-y-3">
          <div className="h-3 w-32 bg-cream border-2 border-ink" />
          <div className="h-6 w-2/3 bg-cream border-2 border-ink" />
          <div className="h-3 w-full bg-cream border-2 border-ink" />
        </div>
      ))}
    </div>
  );
}
