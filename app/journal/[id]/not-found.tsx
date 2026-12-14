import Link from "next/link";

export default function EntryNotFound() {
  return (
    <div className="card bg-yellow p-6 sm:p-8">
      <h1 className="font-display text-3xl uppercase">Entry not found</h1>
      <p className="mt-2">It may have been deleted, or the link is wrong.</p>
      <Link href="/journal" className="btn btn-primary mt-5">
        Back to your journal
      </Link>
    </div>
  );
}
