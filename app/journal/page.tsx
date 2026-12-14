import type { Metadata } from "next";
import Link from "next/link";
import { PlusIcon } from "@/components/icons";
import { FilterBar } from "@/components/journal/FilterBar";
import { Timeline } from "@/components/journal/Timeline";
import { listTimeline, parseFilters } from "@/lib/data";

export const metadata: Metadata = { title: "Journal" };

const NOTICES: Record<string, string> = {
  deleted: "Entry deleted.",
  password: "Password changed.",
};

export default async function JournalPage({ searchParams }: PageProps<"/journal">) {
  const params = await searchParams;
  const filters = parseFilters(params);
  const page = await listTimeline(filters, null);
  const filtered = Boolean(filters.q || filters.kind || filters.from || filters.to);
  const noticeKey = typeof params.notice === "string" ? params.notice : "";

  return (
    <>
      <div className="flex items-end justify-between gap-4 mb-5">
        <h1 className="font-display text-4xl sm:text-5xl uppercase leading-none">Your journal</h1>
      </div>

      {NOTICES[noticeKey] ? (
        <p role="status" className="notice mb-5">
          {NOTICES[noticeKey]}
        </p>
      ) : null}

      <FilterBar filters={filters} />

      <div className="mt-6">
        {page.entries.length === 0 ? (
          filtered ? (
            <div className="card bg-white p-6">
              <h2 className="font-display text-2xl uppercase">No matches</h2>
              <p className="mt-2">No entry fits that search. Try other words or clear the filters.</p>
              <Link href="/journal" className="btn mt-4">
                Clear the search
              </Link>
            </div>
          ) : (
            <div className="card bg-yellow p-6 sm:p-8">
              <h2 className="font-display text-3xl uppercase">Nothing here yet</h2>
              <p className="mt-2 text-lg">Write a few lines about today, add a photo or the song you have on.</p>
              <Link href="/journal/new" className="btn btn-primary mt-5">
                <PlusIcon /> Write your first entry
              </Link>
            </div>
          )
        ) : (
          <Timeline key={JSON.stringify(filters)} initial={page} filters={filters} />
        )}
      </div>

      <Link
        href="/journal/new"
        className="btn btn-primary fixed z-20 right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] sm:right-8 sm:bottom-8 text-lg px-5 min-h-14"
      >
        <PlusIcon /> New entry
      </Link>
    </>
  );
}
