"use server";

import { z } from "zod";
import { getUser } from "@/lib/auth";
import { signPaths } from "@/lib/data";
import { AUDIO_TYPES, BUCKETS, IMAGE_TYPES, LIMITS } from "@/lib/media";
import { resolveSpotify } from "@/lib/spotify";
import { createClient } from "@/lib/supabase/server";
import type { AudioMedia, ImageMedia, SpotifyMedia } from "@/lib/types";
import { entryInput, firstIssue, uuid, type EntryInput } from "@/lib/validation";

// Every action authenticates, validates its input and relies on RLS for ownership.
// Failures come back as values so the editor can keep the user's work and retry.
export type Result<T = null> = { ok: true; data: T } | { ok: false; error: string };

const SIGNED_OUT = "You're logged out. Log in again to save.";
const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

async function session() {
  const user = await getUser();
  if (!user) return null;
  return { user, supabase: await createClient() };
}

/* ---------- Entries ---------- */

export async function createEntry(input: EntryInput): Promise<Result<{ id: string; updatedAt: string }>> {
  const s = await session();
  if (!s) return fail(SIGNED_OUT);
  const parsed = entryInput.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const { data, error } = await s.supabase
    .from("entries")
    .insert({
      user_id: s.user.id,
      title: parsed.data.title || null,
      body: parsed.data.body,
      entry_date: parsed.data.entryDate,
    })
    .select("id, updated_at")
    .single();
  if (error || !data) return fail("Couldn't create the entry. Your text is kept on this device.");
  return { ok: true, data: { id: data.id, updatedAt: data.updated_at } };
}

export async function saveEntry(id: string, input: EntryInput): Promise<Result<{ updatedAt: string }>> {
  const s = await session();
  if (!s) return fail(SIGNED_OUT);
  if (!uuid.safeParse(id).success) return fail("This entry doesn't exist.");
  const parsed = entryInput.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const { data, error } = await s.supabase
    .from("entries")
    .update({ title: parsed.data.title || null, body: parsed.data.body, entry_date: parsed.data.entryDate })
    .eq("id", id)
    .select("updated_at")
    .maybeSingle();
  if (error) return fail("Couldn't save. Your text is kept on this device.");
  if (!data) return fail("This entry doesn't exist any more.");
  return { ok: true, data: { updatedAt: data.updated_at } };
}

// Lists every file under {user}/{entry}/ in a bucket, including uploads that were never attached.
async function listEntryFiles(supabase: Awaited<ReturnType<typeof createClient>>, bucket: string, folder: string) {
  const { data } = await supabase.storage.from(bucket).list(folder, { limit: 1000 });
  return (data ?? []).filter((item) => item.id).map((item) => `${folder}/${item.name}`);
}

export async function deleteEntry(id: string): Promise<Result> {
  const s = await session();
  if (!s) return fail(SIGNED_OUT);
  if (!uuid.safeParse(id).success) return fail("This entry doesn't exist.");

  const { data: entry } = await s.supabase.from("entries").select("id").eq("id", id).maybeSingle();
  if (!entry) return fail("This entry doesn't exist any more.");

  const folder = `${s.user.id}/${id}`;
  const [{ data: media }, imageFiles, audioFiles] = await Promise.all([
    s.supabase.from("entry_media").select("kind, storage_path, thumb_path").eq("entry_id", id),
    listEntryFiles(s.supabase, BUCKETS.image, folder),
    listEntryFiles(s.supabase, BUCKETS.audio, folder),
  ]);
  const images = new Set(imageFiles);
  const audio = new Set(audioFiles);
  for (const m of media ?? []) {
    const target = m.kind === "audio" ? audio : images;
    if (m.storage_path) target.add(m.storage_path);
    if (m.thumb_path) target.add(m.thumb_path);
  }

  // Files first: if Storage fails, the entry stays whole and the user can try again.
  const groups: [string, string[]][] = [
    [BUCKETS.image, [...images]],
    [BUCKETS.audio, [...audio]],
  ];
  for (const [bucket, paths] of groups) {
    if (paths.length === 0) continue;
    const { error } = await s.supabase.storage.from(bucket).remove(paths);
    if (error) return fail("Couldn't delete this entry's files. Nothing was deleted; try again.");
  }

  const { error } = await s.supabase.from("entries").delete().eq("id", id);
  if (error) return fail("Couldn't delete the entry. Try again.");
  return { ok: true, data: null };
}

/* ---------- Uploads ---------- */

const KIND_LIMIT = { image: LIMITS.imagesPerEntry, audio: LIMITS.audioPerEntry } as const;

const uploadRequest = z.object({
  entryId: uuid,
  kind: z.enum(["image", "audio"]),
  files: z
    .array(z.object({ type: z.string().max(100), size: z.number().int().positive(), role: z.enum(["main", "thumb"]) }))
    .min(1)
    .max(2),
});

export type UploadTarget = { path: string; signedUrl: string; role: "main" | "thumb" };

// Hands the browser one-time signed upload URLs inside the user's own entry folder.
// Storage checks the folder policy when the URL is created, and the bucket checks type and size.
export async function prepareUpload(input: z.input<typeof uploadRequest>): Promise<Result<UploadTarget[]>> {
  const s = await session();
  if (!s) return fail(SIGNED_OUT);
  const parsed = uploadRequest.safeParse(input);
  if (!parsed.success) return fail("That file can't be uploaded.");
  const { entryId, kind, files } = parsed.data;

  const types = kind === "image" ? IMAGE_TYPES : AUDIO_TYPES;
  const maxBytes = kind === "image" ? LIMITS.imageBytes : LIMITS.audioBytes;
  for (const file of files) {
    if (!types[file.type]) return fail(kind === "image" ? "Use a JPEG, PNG, WebP, HEIC or GIF photo." : "Use an MP3, M4A, WebM, OGG or WAV file.");
    if (file.size > maxBytes) return fail(kind === "image" ? "Photos can be up to 10 MB." : "Voice memos can be up to 15 MB.");
  }

  const [{ data: entry }, { count }] = await Promise.all([
    s.supabase.from("entries").select("id").eq("id", entryId).maybeSingle(),
    s.supabase.from("entry_media").select("id", { count: "exact", head: true }).eq("entry_id", entryId).eq("kind", kind),
  ]);
  if (!entry) return fail("This entry doesn't exist any more.");
  if ((count ?? 0) >= KIND_LIMIT[kind]) {
    return fail(kind === "image" ? `An entry can hold ${LIMITS.imagesPerEntry} photos.` : `An entry can hold ${LIMITS.audioPerEntry} voice memos.`);
  }

  const base = crypto.randomUUID();
  const targets: UploadTarget[] = [];
  for (const file of files) {
    const path = `${s.user.id}/${entryId}/${base}${file.role === "thumb" ? "-thumb" : ""}.${types[file.type]}`;
    const { data, error } = await s.supabase.storage.from(BUCKETS[kind]).createSignedUploadUrl(path);
    if (error || !data) return fail("Couldn't start the upload. Try again.");
    targets.push({ path, signedUrl: data.signedUrl, role: file.role });
  }
  return { ok: true, data: targets };
}

function ownsPath(userId: string, entryId: string, path: string | null | undefined, exts: Record<string, string>) {
  if (!path) return false;
  const prefix = `${userId}/${entryId}/`;
  if (!path.startsWith(prefix)) return false;
  const name = path.slice(prefix.length);
  const match = name.match(/^[0-9a-f-]{36}(-thumb)?\.([a-z0-9]+)$/);
  return Boolean(match && Object.values(exts).includes(match[2]));
}

async function removeQuietly(supabase: Awaited<ReturnType<typeof createClient>>, bucket: string, paths: string[]) {
  if (paths.length) await supabase.storage.from(bucket).remove(paths);
}

const imageAttach = z.object({
  entryId: uuid,
  path: z.string().max(200),
  thumbPath: z.string().max(200).nullable(),
  mimeType: z.string().max(100),
  size: z.number().int().positive().max(LIMITS.imageBytes),
  width: z.number().int().positive().max(20000),
  height: z.number().int().positive().max(20000),
});

export async function attachImage(input: z.input<typeof imageAttach>): Promise<Result<ImageMedia>> {
  const s = await session();
  if (!s) return fail(SIGNED_OUT);
  const parsed = imageAttach.safeParse(input);
  if (!parsed.success || !IMAGE_TYPES[parsed.data.mimeType]) return fail("That photo can't be saved.");
  const v = parsed.data;
  if (!ownsPath(s.user.id, v.entryId, v.path, IMAGE_TYPES) || (v.thumbPath && !ownsPath(s.user.id, v.entryId, v.thumbPath, IMAGE_TYPES))) {
    return fail("That photo can't be saved.");
  }

  const { data, error } = await s.supabase
    .from("entry_media")
    .insert({
      entry_id: v.entryId,
      user_id: s.user.id,
      kind: "image",
      storage_path: v.path,
      thumb_path: v.thumbPath,
      mime_type: v.mimeType,
      size_bytes: v.size,
      width: v.width,
      height: v.height,
    })
    .select("id")
    .single();
  if (error || !data) {
    await removeQuietly(s.supabase, BUCKETS.image, [v.path, ...(v.thumbPath ? [v.thumbPath] : [])]);
    return fail(error?.message.includes("media_limit_reached") ? `An entry can hold ${LIMITS.imagesPerEntry} photos.` : "Couldn't save the photo. Try again.");
  }

  const signed = await signPaths(s.supabase, BUCKETS.image, [v.path, ...(v.thumbPath ? [v.thumbPath] : [])]);
  const url = signed.get(v.path) ?? null;
  return {
    ok: true,
    data: { kind: "image", id: data.id, url, thumbUrl: (v.thumbPath && signed.get(v.thumbPath)) || url, width: v.width, height: v.height, alt: "" },
  };
}

const audioAttach = z.object({
  entryId: uuid,
  path: z.string().max(200),
  mimeType: z.string().max(100),
  size: z.number().int().positive().max(LIMITS.audioBytes),
  durationSec: z.number().positive().max(LIMITS.audioSeconds + 5),
});

export async function attachAudio(input: z.input<typeof audioAttach>): Promise<Result<AudioMedia>> {
  const s = await session();
  if (!s) return fail(SIGNED_OUT);
  const parsed = audioAttach.safeParse(input);
  if (!parsed.success || !AUDIO_TYPES[parsed.data.mimeType]) return fail("That voice memo can't be saved.");
  const v = parsed.data;
  if (!ownsPath(s.user.id, v.entryId, v.path, AUDIO_TYPES)) return fail("That voice memo can't be saved.");

  const { data, error } = await s.supabase
    .from("entry_media")
    .insert({
      entry_id: v.entryId,
      user_id: s.user.id,
      kind: "audio",
      storage_path: v.path,
      mime_type: v.mimeType,
      size_bytes: v.size,
      duration_sec: Math.round(v.durationSec * 100) / 100,
    })
    .select("id")
    .single();
  if (error || !data) {
    await removeQuietly(s.supabase, BUCKETS.audio, [v.path]);
    return fail(error?.message.includes("media_limit_reached") ? `An entry can hold ${LIMITS.audioPerEntry} voice memos.` : "Couldn't save the voice memo. Try again.");
  }
  const signed = await signPaths(s.supabase, BUCKETS.audio, [v.path]);
  return {
    ok: true,
    data: { kind: "audio", id: data.id, url: signed.get(v.path) ?? null, mimeType: v.mimeType, durationSec: v.durationSec },
  };
}

// Cleans up files whose upload finished but whose attach step never ran.
export async function discardUploads(entryId: string, kind: "image" | "audio", paths: string[]): Promise<Result> {
  const s = await session();
  if (!s) return fail(SIGNED_OUT);
  if (!uuid.safeParse(entryId).success) return fail("Nothing to discard.");
  const types = kind === "image" ? IMAGE_TYPES : AUDIO_TYPES;
  const own = paths.slice(0, 4).filter((p) => ownsPath(s.user.id, entryId, p, types));
  await removeQuietly(s.supabase, BUCKETS[kind], own);
  return { ok: true, data: null };
}

/* ---------- Spotify ---------- */

export async function attachSpotify(entryId: string, url: string): Promise<Result<SpotifyMedia>> {
  const s = await session();
  if (!s) return fail(SIGNED_OUT);
  if (!uuid.safeParse(entryId).success || typeof url !== "string") return fail("That doesn't look like a Spotify link.");

  const resolved = await resolveSpotify(url);
  if (!resolved.ok) return fail(resolved.error);
  const item = resolved.item;

  const { data, error } = await s.supabase
    .from("entry_media")
    .insert({
      entry_id: entryId,
      user_id: s.user.id,
      kind: "spotify",
      spotify_type: item.type,
      spotify_id: item.id,
      spotify_url: item.url,
      title: item.title,
      thumbnail_url: item.thumbnailUrl,
    })
    .select("id")
    .single();
  if (error || !data) {
    return fail(error?.message.includes("media_limit_reached") ? `An entry can hold ${LIMITS.songsPerEntry} songs.` : "Couldn't add the song. Try again.");
  }
  return {
    ok: true,
    data: { kind: "spotify", id: data.id, spotifyType: item.type, spotifyId: item.id, spotifyUrl: item.url, title: item.title, thumbnailUrl: item.thumbnailUrl },
  };
}

/* ---------- Editing media ---------- */

export async function removeMedia(mediaId: string): Promise<Result> {
  const s = await session();
  if (!s) return fail(SIGNED_OUT);
  if (!uuid.safeParse(mediaId).success) return fail("That item doesn't exist.");

  const { data: row } = await s.supabase
    .from("entry_media")
    .select("id, kind, storage_path, thumb_path")
    .eq("id", mediaId)
    .maybeSingle();
  if (!row) return fail("That item doesn't exist any more.");

  if (row.kind !== "spotify") {
    const paths = [row.storage_path, row.thumb_path].filter(Boolean) as string[];
    const { error } = await s.supabase.storage.from(row.kind === "audio" ? BUCKETS.audio : BUCKETS.image).remove(paths);
    if (error) return fail("Couldn't remove the file. Try again.");
  }
  const { error } = await s.supabase.from("entry_media").delete().eq("id", mediaId);
  if (error) return fail("Couldn't remove it. Try again.");
  return { ok: true, data: null };
}

export async function reorderMedia(entryId: string, orderedIds: string[]): Promise<Result> {
  const s = await session();
  if (!s) return fail(SIGNED_OUT);
  const parsed = z.object({ entryId: uuid, ids: z.array(uuid).min(1).max(20) }).safeParse({ entryId, ids: orderedIds });
  if (!parsed.success) return fail("Couldn't save the new order.");
  const { error } = await s.supabase.rpc("reorder_entry_media", { target_entry_id: parsed.data.entryId, ordered_ids: parsed.data.ids });
  if (error) return fail("Couldn't save the new order.");
  return { ok: true, data: null };
}

export async function updateAltText(mediaId: string, alt: string): Promise<Result> {
  const s = await session();
  if (!s) return fail(SIGNED_OUT);
  const parsed = z.object({ id: uuid, alt: z.string().max(LIMITS.altChars) }).safeParse({ id: mediaId, alt });
  if (!parsed.success) return fail(`Descriptions can be up to ${LIMITS.altChars} characters.`);
  const { error } = await s.supabase
    .from("entry_media")
    .update({ alt_text: parsed.data.alt.trim() || null })
    .eq("id", parsed.data.id);
  if (error) return fail("Couldn't save the description.");
  return { ok: true, data: null };
}
