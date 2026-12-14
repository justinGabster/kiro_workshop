"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { EntryCard } from "@/components/journal/EntryCard";
import { formatMonth, monthKey } from "@/lib/dates";
import type { TimelineCursor, TimelineEntry, TimelineFilters, TimelinePage } from "@/lib/types";

// Entries grouped by month, newest first, loading 20 more as the end comes into view.
export function Timeline({ initial, filters }: { initial: TimelinePage; filters: TimelineFilters }) {
  const [entries, setEntries] = useState<TimelineEntry[]>(initial.entries);
  const [cursor, setCursor] = useState<TimelineCursor | null>(initial.nextCursor);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const sentinel = useRef<HTMLDivElement>(null);
  const loading = useRef(false);

  const loadMore = useCallback(async () => {
    if (!cursor || loading.current) return;
    loading.current = true;
    setStatus("loading");
    const params = new URLSearchParams({ before: cursor.entryDate, created: cursor.createdAt });
    for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
    try {
      const res = await fetch(`/api/entries?${params}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const page = (await res.json()) as TimelinePage;
      setEntries((prev) => {
        const seen = new Set(prev.map((e) => e.id));
        return [...prev, ...page.entries.filter((e) => !seen.has(e.id))];
      });
      setCursor(page.nextCursor);
      setStatus("idle");
    } catch {
      setStatus("error");
    } finally {
      loading.current = false;
    }
  }, [cursor, filters]);

  useEffect(() => {
    const node = sentinel.current;
    if (!node || !cursor || status === "error") return;
    const observer = new IntersectionObserver((items) => items.some((i) => i.isIntersecting) && loadMore(), {
      rootMargin: "600px 0px",
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [cursor, loadMore, status]);

  return (
    <div>
      <ol className="space-y-5" aria-label="Entries, newest first">
        {entries.map((entry, index) => {
          const showMonth = index === 0 || monthKey(entries[index - 1].entryDate) !== monthKey(entry.entryDate);
          return (
            <li key={entry.id}>
              {showMonth ? (
                <h2 className="tag text-base mt-4 mb-4 shadow-brutal-sm">{formatMonth(entry.entryDate)}</h2>
              ) : null}
              <EntryCard entry={entry} priority={index === 0} />
            </li>
          );
        })}
      </ol>

      <div ref={sentinel} aria-live="polite" className="mt-8 flex justify-center">
        {status === "loading" ? <p className="meta">Loading more entries…</p> : null}
        {status === "error" ? (
          <button type="button" className="btn" onClick={() => loadMore()}>
            Couldn&apos;t load more. Try again
          </button>
        ) : null}
        {!cursor && entries.length > 5 ? <p className="meta text-navy">That&apos;s every entry.</p> : null}
      </div>
    </div>
  );
}
