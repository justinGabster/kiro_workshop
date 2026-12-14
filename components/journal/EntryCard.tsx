/* eslint-disable @next/next/no-img-element -- photos come from private Storage via short-lived signed URLs and are already resized in the browser */
import Link from "next/link";
import { MicIcon, MusicIcon, PhotoIcon } from "@/components/icons";
import { formatEntryDate } from "@/lib/dates";
import type { TimelineEntry } from "@/lib/types";

export function EntryCard({ entry, priority = false }: { entry: TimelineEntry; priority?: boolean }) {
  const title = entry.title || entry.excerpt.split("\n")[0]?.slice(0, 80) || "Untitled entry";
  const excerpt = entry.title ? entry.excerpt : entry.excerpt.split("\n").slice(1).join(" ");

  return (
    <Link href={`/journal/${entry.id}`} className="card flex gap-4 p-4 sm:p-5 bg-white">
      <div className="min-w-0 flex-1">
        <p className="meta text-navy">
          <time dateTime={entry.entryDate}>{formatEntryDate(entry.entryDate)}</time>
        </p>
        <h3 className="mt-1 font-display text-xl sm:text-2xl leading-tight uppercase break-words">{title}</h3>
        {excerpt ? <p className="mt-2 line-clamp-3 text-[1rem] whitespace-pre-line break-words">{excerpt}</p> : null}
        {entry.photoCount || entry.audioCount || entry.songCount ? (
          <ul className="mt-3 flex flex-wrap gap-2" aria-label="Attachments">
            {entry.photoCount ? (
              <li className="tag bg-cream">
                <PhotoIcon size={16} />
                {entry.photoCount} {entry.photoCount === 1 ? "photo" : "photos"}
              </li>
            ) : null}
            {entry.audioCount ? (
              <li className="tag bg-cream">
                <MicIcon size={16} />
                {entry.audioCount} {entry.audioCount === 1 ? "memo" : "memos"}
              </li>
            ) : null}
            {entry.songCount ? (
              <li className="tag bg-yellow normal-case max-w-full">
                <MusicIcon size={16} className="shrink-0" />
                <span className="truncate">{entry.songTitle ?? "Spotify"}</span>
              </li>
            ) : null}
          </ul>
        ) : null}
      </div>
      {entry.cover ? (
        <img
          src={entry.cover.url}
          alt={entry.cover.alt}
          width={entry.cover.width}
          height={entry.cover.height}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          decoding="async"
          className="w-24 h-24 sm:w-32 sm:h-32 shrink-0 object-cover border-[3px] border-ink bg-cream"
        />
      ) : null}
    </Link>
  );
}
