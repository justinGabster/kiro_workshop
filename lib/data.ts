import "server-only";
import { createClient } from "@/lib/supabase/server";
import { BUCKETS, LIMITS } from "@/lib/media";
import { isIsoDate } from "@/lib/dates";
import type { SpotifyType } from "@/lib/spotify";
import type {
  EntryData,
  MediaData,
  TimelineCursor,
  TimelineEntry,
  TimelineFilters,
  TimelinePage,
} from "@/lib/types";
import { uuid } from "@/lib/validation";

type Client = Awaited<ReturnType<typeof createClient>>;

const PAGE_SIZE = 20;

// Signs many paths in one request per bucket. Unknown or failed paths map to null.
export async function signPaths(supabase: Client, bucket: string, paths: string[]) {
  const unique = [...new Set(paths.filter(Boolean))];
  const result = new Map<string, string>();
  if (unique.length === 0) return result;
  const { data } = await supabase.storage.from(bucket).createSignedUrls(unique, LIMITS.signedUrlSeconds);
  for (const row of data ?? []) {
    if (row.path && row.signedUrl && !row.error) result.set(row.path, row.signedUrl);
  }
  return result;
}

export function parseFilters(params: Record<string, string | string[] | undefined>): TimelineFilters {
  const pick = (key: string) => {
    const value = params[key];
    return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
  };
  const kind = pick("kind");
  const from = pick("from");
  const to = pick("to");
  return {
    q: pick("q").slice(0, 200),
    kind: kind === "image" || kind === "audio" || kind === "spotify" ? kind : "",
    from: isIsoDate(from) ? from : "",
    to: isIsoDate(to) ? to : "",
  };
}

export async function listTimeline(filters: TimelineFilters, cursor: TimelineCursor | null): Promise<TimelinePage> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_entries", {
    page_size: PAGE_SIZE + 1,
    ...(cursor ? { before_entry_date: cursor.entryDate, before_created_at: cursor.createdAt } : {}),
    ...(filters.q ? { search_query: filters.q } : {}),
    ...(filters.kind ? { media_kind: filters.kind } : {}),
    ...(filters.from ? { from_date: filters.from } : {}),
    ...(filters.to ? { to_date: filters.to } : {}),
  });
  if (error) throw new Error("Couldn't load your entries.");

  const rows = data ?? [];
  const hasMore = rows.length > PAGE_SIZE;
  const page = rows.slice(0, PAGE_SIZE);

  const coverPaths = page.map((row) => (row.cover_thumb_path ?? row.cover_path) as string | null).filter(Boolean) as string[];
  const signed = await signPaths(supabase, BUCKETS.image, coverPaths);

  const entries: TimelineEntry[] = page.map((row) => {
    const coverPath = (row.cover_thumb_path ?? row.cover_path) as string | null;
    const coverUrl = coverPath ? signed.get(coverPath) : undefined;
    return {
      id: row.id,
      title: row.title ?? "",
      excerpt: row.excerpt ?? "",
      entryDate: row.entry_date,
      createdAt: row.created_at,
      photoCount: row.photo_count,
      audioCount: row.audio_count,
      songCount: row.spotify_count,
      songTitle: row.song_title ?? null,
      cover: coverUrl
        ? { url: coverUrl, alt: row.cover_alt ?? "", width: row.cover_width ?? 4, height: row.cover_height ?? 3 }
        : null,
    };
  });

  const last = page[page.length - 1];
  return {
    entries,
    nextCursor: hasMore && last ? { entryDate: last.entry_date, createdAt: last.created_at } : null,
  };
}

export async function getEntry(id: string): Promise<{ entry: EntryData; media: MediaData[] } | null> {
  if (!uuid.safeParse(id).success) return null;
  const supabase = await createClient();

  const [{ data: entry }, { data: rows }] = await Promise.all([
    supabase.from("entries").select("id, title, body, entry_date, updated_at").eq("id", id).maybeSingle(),
    supabase
      .from("entry_media")
      .select(
        "id, kind, position, storage_path, thumb_path, mime_type, duration_sec, width, height, alt_text, spotify_type, spotify_id, spotify_url, title, thumbnail_url, created_at",
      )
      .eq("entry_id", id)
      .order("position")
      .order("created_at"),
  ]);
  if (!entry) return null;

  const media = rows ?? [];
  const imagePaths = media.filter((m) => m.kind === "image").flatMap((m) => [m.storage_path, m.thumb_path]);
  const audioPaths = media.filter((m) => m.kind === "audio").map((m) => m.storage_path);
  const [images, audio] = await Promise.all([
    signPaths(supabase, BUCKETS.image, imagePaths.filter(Boolean) as string[]),
    signPaths(supabase, BUCKETS.audio, audioPaths.filter(Boolean) as string[]),
  ]);

  const items: MediaData[] = media.flatMap((m): MediaData[] => {
    if (m.kind === "image" && m.storage_path) {
      const url = images.get(m.storage_path) ?? null;
      return [
        {
          kind: "image",
          id: m.id,
          url,
          thumbUrl: (m.thumb_path && images.get(m.thumb_path)) || url,
          width: m.width ?? 4,
          height: m.height ?? 3,
          alt: m.alt_text ?? "",
        },
      ];
    }
    if (m.kind === "audio" && m.storage_path) {
      return [
        {
          kind: "audio",
          id: m.id,
          url: audio.get(m.storage_path) ?? null,
          mimeType: m.mime_type ?? "audio/mp4",
          durationSec: Number(m.duration_sec ?? 0),
        },
      ];
    }
    if (m.kind === "spotify" && m.spotify_type && m.spotify_id && m.spotify_url) {
      return [
        {
          kind: "spotify",
          id: m.id,
          spotifyType: m.spotify_type as SpotifyType,
          spotifyId: m.spotify_id,
          spotifyUrl: m.spotify_url,
          title: m.title,
          thumbnailUrl: m.thumbnail_url,
        },
      ];
    }
    return [];
  });

  return {
    entry: {
      id: entry.id,
      title: entry.title ?? "",
      body: entry.body,
      entryDate: entry.entry_date,
      updatedAt: entry.updated_at,
    },
    media: items,
  };
}

export async function getProfile() {
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("display_name").maybeSingle();
  return { displayName: data?.display_name ?? "" };
}
