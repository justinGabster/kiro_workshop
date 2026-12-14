import Form from "next/form";
import Link from "next/link";
import { SearchIcon } from "@/components/icons";
import type { TimelineFilters } from "@/lib/types";

// Search and filters live in the URL (?q=&kind=&from=&to=), so results can be bookmarked and
// the page renders them on the server with no extra JavaScript.
export function FilterBar({ filters }: { filters: TimelineFilters }) {
  const active = Boolean(filters.q || filters.kind || filters.from || filters.to);
  return (
    <Form action="/journal" className="card bg-white p-4 space-y-3" role="search" aria-label="Search entries">
      <div className="flex gap-2">
        <label htmlFor="q" className="sr-only">
          Search your entries
        </label>
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={filters.q}
          placeholder="Search your entries"
          maxLength={200}
          className="input"
        />
        <button type="submit" className="btn btn-primary btn-icon shrink-0 w-12" aria-label="Search">
          <SearchIcon />
        </button>
      </div>
      <details open={Boolean(filters.kind || filters.from || filters.to)}>
        <summary className="cursor-pointer font-bold min-h-11 flex items-center">Filter by date or attachment</summary>
        <div className="grid gap-3 sm:grid-cols-3 pt-2">
          <div>
            <label htmlFor="kind" className="field-label">
              Has
            </label>
            <select id="kind" name="kind" defaultValue={filters.kind} className="input">
              <option value="">Anything</option>
              <option value="image">Photos</option>
              <option value="audio">Voice memos</option>
              <option value="spotify">Songs</option>
            </select>
          </div>
          <div>
            <label htmlFor="from" className="field-label">
              From
            </label>
            <input id="from" name="from" type="date" defaultValue={filters.from} className="input" />
          </div>
          <div>
            <label htmlFor="to" className="field-label">
              To
            </label>
            <input id="to" name="to" type="date" defaultValue={filters.to} className="input" />
          </div>
        </div>
        <div className="flex flex-wrap gap-2 pt-3">
          <button type="submit" className="btn btn-yellow btn-small">
            Apply filters
          </button>
          {active ? (
            <Link href="/journal" className="btn btn-small">
              Clear
            </Link>
          ) : null}
        </div>
      </details>
    </Form>
  );
}
