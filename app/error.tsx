"use client";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="main" className="flex-1 flex items-center justify-center p-6">
      <div className="card bg-yellow p-8 max-w-md w-full" role="alert">
        <h1 className="font-display text-3xl uppercase">Something went wrong</h1>
        <p className="mt-2">The page couldn&apos;t load. Your saved entries are safe.</p>
        <button type="button" className="btn btn-primary mt-5" onClick={reset}>
          Try again
        </button>
      </div>
    </main>
  );
}
