import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="flex-1 flex items-center justify-center p-6">
      <div className="card bg-yellow p-8 max-w-md w-full">
        <p className="meta">404</p>
        <h1 className="mt-2 font-display text-3xl uppercase">Page not found</h1>
        <p className="mt-2">The link may be wrong, or the page was moved.</p>
        <Link href="/journal" className="btn btn-primary mt-5">
          Open your journal
        </Link>
      </div>
    </main>
  );
}
