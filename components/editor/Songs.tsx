"use client";
/* eslint-disable @next/next/no-img-element -- song covers come from Spotify's CDN */

import { useEffect, useRef, useState } from "react";
import { attachSpotify, removeMedia } from "@/app/journal/actions";
import { MusicIcon, TrashIcon } from "@/components/icons";
import { LIMITS } from "@/lib/media";
import { NOT_SPOTIFY, parseSpotifyUrl, type SpotifyItem } from "@/lib/spotify";
import type { SpotifyMedia } from "@/lib/types";

type Preview = { state: "idle" } | { state: "checking" } | { state: "ok"; item: SpotifyItem } | { state: "error"; error: string };

export function Songs({
  initial,
  ensureEntry,
  open,
  onClose,
}: {
  initial: SpotifyMedia[];
  ensureEntry: () => Promise<string | null>;
  open: boolean;
  onClose: () => void;
}) {
  const [songs, setSongs] = useState<SpotifyMedia[]>(initial);
  const [url, setUrl] = useState("");
  // The server's answer, kept with the link it was for; the preview is derived from it below.
  const [checked, setChecked] = useState<{ url: string; preview: Preview } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const full = songs.length >= LIMITS.songsPerEntry;

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  // Checks the link as it is pasted or typed, then asks the server for the song's title.
  const text = url.trim();
  const looksValid = text ? Boolean(parseSpotifyUrl(text)) : false;
  const preview: Preview = !text
    ? { state: "idle" }
    : !looksValid
      ? { state: "error", error: NOT_SPOTIFY }
      : checked?.url === text
        ? checked.preview
        : { state: "checking" };

  useEffect(() => {
    if (!text || !looksValid) return;
    const setPreview = (value: Preview) => setChecked({ url: text, preview: value });
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch("/api/spotify/resolve", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ url: text }),
          signal: controller.signal,
        });
        const data = (await res.json()) as { ok: true; item: SpotifyItem } | { ok: false; error: string };
        setPreview(data.ok ? { state: "ok", item: data.item } : { state: "error", error: data.error });
      } catch (e) {
        if (!controller.signal.aborted) setPreview({ state: "error", error: "Couldn't check that link. Check your connection." });
        void e;
      }
    }, 350);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [text, looksValid]);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (preview.state !== "ok" || saving) return;
    setSaving(true);
    setError(null);
    const entryId = await ensureEntry();
    const result = entryId ? await attachSpotify(entryId, preview.item.url).catch(() => null) : null;
    setSaving(false);
    if (!result?.ok) return setError(result?.error ?? "Couldn't add the song. Try again.");
    setSongs((list) => [...list, result.data]);
    setUrl("");
    onClose();
  }

  async function remove(song: SpotifyMedia) {
    const result = await removeMedia(song.id).catch(() => null);
    if (!result?.ok) return setError(result?.error ?? "Couldn't remove the song.");
    setSongs((list) => list.filter((s) => s.id !== song.id));
  }

  const invalid = preview.state === "error";

  return (
    <section aria-labelledby="songs-title" className="space-y-3">
      {songs.length || open ? (
        <h2 id="songs-title" className="tag">
          <MusicIcon size={16} /> Songs · {songs.length}/{LIMITS.songsPerEntry}
        </h2>
      ) : (
        <h2 id="songs-title" className="sr-only">
          Songs
        </h2>
      )}

      {songs.length ? (
        <ul className="space-y-3">
          {songs.map((song) => (
            <li key={song.id} className="card bg-white p-3 flex items-center gap-3">
              {song.thumbnailUrl ? (
                <img src={song.thumbnailUrl} alt="" width={56} height={56} className="w-14 h-14 border-[3px] border-ink object-cover shrink-0" />
              ) : (
                <span className="w-14 h-14 border-[3px] border-ink bg-yellow flex items-center justify-center shrink-0">
                  <MusicIcon />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="font-bold truncate">{song.title ?? "Spotify " + song.spotifyType}</p>
                <p className="meta text-navy capitalize">Spotify {song.spotifyType}</p>
              </div>
              <button type="button" className="btn btn-danger btn-icon shrink-0" onClick={() => remove(song)} aria-label={`Remove ${song.title ?? "song"}`}>
                <TrashIcon size={18} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {open ? (
        <form onSubmit={add} className="card bg-yellow p-4 sm:p-5 space-y-3">
          {full ? (
            <p className="font-semibold">This entry has {LIMITS.songsPerEntry} songs, the most it can hold.</p>
          ) : (
            <>
              <label htmlFor="spotify-url" className="field-label">
                Paste a Spotify link
              </label>
              <input
                ref={input}
                id="spotify-url"
                className="input"
                type="url"
                inputMode="url"
                autoComplete="off"
                placeholder="https://open.spotify.com/track/…"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                aria-invalid={invalid}
                aria-describedby="spotify-status"
              />
              <div id="spotify-status" aria-live="polite" className="min-h-6">
                {preview.state === "checking" ? <p className="meta">Checking the link…</p> : null}
                {preview.state === "error" ? <p className="font-bold text-ink bg-red inline-block px-2 border-2 border-ink">{preview.error}</p> : null}
                {preview.state === "ok" ? (
                  <p className="font-bold">
                    Found: {preview.item.title ?? `a Spotify ${preview.item.type}`}
                  </p>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-3">
                <button type="submit" className="btn btn-primary" disabled={preview.state !== "ok" || saving}>
                  <MusicIcon /> {saving ? "Adding…" : "Add song"}
                </button>
                <button type="button" className="btn btn-small" onClick={onClose}>
                  Close
                </button>
              </div>
            </>
          )}
          {error ? (
            <p role="alert" className="notice notice-error">
              {error}
            </p>
          ) : null}
        </form>
      ) : null}
    </section>
  );
}
