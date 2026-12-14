import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon, MicIcon, MusicIcon, PencilIcon } from "@/components/icons";
import { AudioPlayer } from "@/components/journal/AudioPlayer";
import { DeleteEntryButton } from "@/components/journal/DeleteEntryButton";
import { PhotoGrid } from "@/components/journal/PhotoGrid";
import { SpotifyEmbed } from "@/components/journal/SpotifyEmbed";
import { getEntry } from "@/lib/data";
import { formatLongDate } from "@/lib/dates";
import type { AudioMedia, ImageMedia, SpotifyMedia } from "@/lib/types";

export const metadata: Metadata = { title: "Entry" };

export default async function EntryPage({ params }: PageProps<"/journal/[id]">) {
  const { id } = await params;
  const result = await getEntry(id);
  if (!result) notFound();
  const { entry, media } = result;

  const photos = media.filter((m): m is ImageMedia => m.kind === "image");
  const memos = media.filter((m): m is AudioMedia => m.kind === "audio");
  const songs = media.filter((m): m is SpotifyMedia => m.kind === "spotify");

  return (
    <article className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/journal" className="btn btn-small">
          <ArrowLeftIcon size={18} /> Journal
        </Link>
        <div className="flex gap-3">
          <Link href={`/journal/${entry.id}/edit`} className="btn btn-yellow">
            <PencilIcon /> Edit
          </Link>
          <DeleteEntryButton entryId={entry.id} />
        </div>
      </div>

      <header className="card bg-yellow p-5 sm:p-7">
        <p className="meta text-navy">
          <time dateTime={entry.entryDate}>{formatLongDate(entry.entryDate)}</time>
        </p>
        <h1 className="mt-2 font-display text-3xl sm:text-5xl uppercase leading-[1.05] break-words">
          {entry.title || "Untitled entry"}
        </h1>
      </header>

      {entry.body ? (
        <section className="card bg-white p-5 sm:p-7" aria-label="Entry text">
          {/* Plain text, escaped by React; line breaks kept with pre-wrap. */}
          <div className="whitespace-pre-wrap break-words text-[1.0625rem] leading-[1.7]">{entry.body}</div>
        </section>
      ) : null}

      {photos.length ? (
        <section className="space-y-3" aria-labelledby="photos-heading">
          <h2 id="photos-heading" className="tag">
            Photos · {photos.length}
          </h2>
          <PhotoGrid photos={photos} />
        </section>
      ) : null}

      {memos.length ? (
        <section className="space-y-3" aria-labelledby="memos-heading">
          <h2 id="memos-heading" className="tag">
            <MicIcon size={16} /> Voice memos
          </h2>
          <ul className="space-y-3">
            {memos.map((memo, i) => (
              <li key={memo.id} className="card bg-white p-4">
                <AudioPlayer src={memo.url} durationSec={memo.durationSec} label={`voice memo ${i + 1}`} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {songs.length ? (
        <section className="space-y-3" aria-labelledby="songs-heading">
          <h2 id="songs-heading" className="tag">
            <MusicIcon size={16} /> {songs.length === 1 ? "Song" : "Songs"}
          </h2>
          <ul className="space-y-3">
            {songs.map((song) => (
              <li key={song.id} className="card bg-navy p-2">
                <SpotifyEmbed type={song.spotifyType} id={song.spotifyId} title={song.title} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {!entry.body && media.length === 0 ? (
        <div className="card bg-white p-6">
          <p>This entry is empty.</p>
          <Link href={`/journal/${entry.id}/edit`} className="btn btn-primary mt-4">
            <PencilIcon /> Write something
          </Link>
        </div>
      ) : null}
    </article>
  );
}
