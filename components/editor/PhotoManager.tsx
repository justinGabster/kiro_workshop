"use client";
/* eslint-disable @next/next/no-img-element -- previews are blob: URLs and private signed URLs */

import { useRef, useState } from "react";
import { attachImage, discardUploads, prepareUpload, removeMedia, reorderMedia, updateAltText } from "@/app/journal/actions";
import { ArrowLeftIcon, ArrowRightIcon, PhotoIcon, TrashIcon } from "@/components/icons";
import { prepareImage } from "@/lib/client/image";
import { uploadToSignedUrl } from "@/lib/client/upload";
import { IMAGE_ACCEPT, LIMITS } from "@/lib/media";
import type { ImageMedia } from "@/lib/types";

type Item = {
  key: string;
  media: ImageMedia | null;
  preview: string | null;
  progress: number | null;
  error: string | null;
  file: File | null;
};

const fromMedia = (m: ImageMedia): Item => ({ key: m.id, media: m, preview: null, progress: null, error: null, file: null });

export function PhotoManager({
  initial,
  ensureEntry,
  pickerRef,
}: {
  initial: ImageMedia[];
  ensureEntry: () => Promise<string | null>;
  pickerRef: React.RefObject<HTMLInputElement | null>;
}) {
  const [items, setItems] = useState<Item[]>(() => initial.map(fromMedia));
  const [message, setMessage] = useState<string | null>(null);
  const queue = useRef(Promise.resolve());

  const patch = (key: string, change: Partial<Item>) =>
    setItems((list) => list.map((item) => (item.key === key ? { ...item, ...change } : item)));

  async function upload(key: string, file: File) {
    patch(key, { error: null, progress: 0 });
    const entryId = await ensureEntry();
    if (!entryId) return patch(key, { progress: null, error: "Write something or try again: the entry couldn't be created." });

    let prepared;
    try {
      prepared = await prepareImage(file);
    } catch (e) {
      return patch(key, { progress: null, error: e instanceof Error ? e.message : "Couldn't prepare that photo." });
    }

    const targets = await prepareUpload({
      entryId,
      kind: "image",
      files: [
        { type: prepared.main.type, size: prepared.main.size, role: "main" },
        ...(prepared.thumb ? [{ type: prepared.thumb.type, size: prepared.thumb.size, role: "thumb" as const }] : []),
      ],
    }).catch(() => null);
    if (!targets?.ok) return patch(key, { progress: null, error: targets?.error ?? "Couldn't start the upload. Check your connection." });

    const main = targets.data.find((t) => t.role === "main")!;
    const thumb = targets.data.find((t) => t.role === "thumb") ?? null;
    try {
      const total = prepared.main.size + (prepared.thumb?.size ?? 0);
      await uploadToSignedUrl(main.signedUrl, prepared.main, (f) => patch(key, { progress: (f * prepared.main.size) / total }));
      if (thumb && prepared.thumb) await uploadToSignedUrl(thumb.signedUrl, prepared.thumb);
    } catch (e) {
      void discardUploads(entryId, "image", targets.data.map((t) => t.path)).catch(() => null);
      return patch(key, { progress: null, error: e instanceof Error ? e.message : "The upload failed." });
    }

    const saved = await attachImage({
      entryId,
      path: main.path,
      thumbPath: thumb?.path ?? null,
      mimeType: prepared.main.type,
      size: prepared.main.size,
      width: prepared.width,
      height: prepared.height,
    }).catch(() => null);
    if (!saved?.ok) return patch(key, { progress: null, error: saved?.error ?? "Couldn't save the photo. Try again." });
    patch(key, { media: saved.data, progress: null, file: null });
  }

  function onPick(files: FileList | null) {
    if (!files?.length) return;
    setMessage(null);
    const room = LIMITS.imagesPerEntry - items.length;
    const picked = Array.from(files).slice(0, Math.max(0, room));
    if (files.length > picked.length) setMessage(`An entry can hold ${LIMITS.imagesPerEntry} photos, so only ${picked.length} were added.`);
    const added = picked.map((file) => ({
      key: crypto.randomUUID(),
      media: null,
      preview: URL.createObjectURL(file),
      progress: 0,
      error: null,
      file,
    }));
    setItems((list) => [...list, ...added]);
    // One at a time keeps memory low on phones and keeps the order the user picked.
    for (const item of added) queue.current = queue.current.then(() => upload(item.key, item.file));
  }

  async function remove(item: Item) {
    if (item.media) {
      const result = await removeMedia(item.media.id).catch(() => null);
      if (!result?.ok) return setMessage(result?.error ?? "Couldn't remove the photo.");
    }
    if (item.preview) URL.revokeObjectURL(item.preview);
    setItems((list) => list.filter((i) => i.key !== item.key));
  }

  async function move(index: number, delta: number) {
    const next = [...items];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setItems(next);
    const ids = next.map((i) => i.media?.id).filter(Boolean) as string[];
    const entryId = await ensureEntry();
    if (entryId && ids.length > 1) {
      const result = await reorderMedia(entryId, ids).catch(() => null);
      if (!result?.ok) setMessage("Couldn't save the new order.");
    }
  }

  async function saveAlt(item: Item, alt: string) {
    if (!item.media || alt === item.media.alt) return;
    const result = await updateAltText(item.media.id, alt).catch(() => null);
    if (result?.ok) patch(item.key, { media: { ...item.media, alt } });
    else setMessage(result?.error ?? "Couldn't save the description.");
  }

  return (
    <section aria-labelledby="photos-title" className="space-y-3">
      <input
        ref={pickerRef}
        type="file"
        accept={IMAGE_ACCEPT}
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          onPick(e.target.files);
          e.target.value = "";
        }}
      />
      {items.length || message ? (
        <h2 id="photos-title" className="tag">
          <PhotoIcon size={16} /> Photos · {items.length}/{LIMITS.imagesPerEntry}
        </h2>
      ) : (
        <h2 id="photos-title" className="sr-only">
          Photos
        </h2>
      )}
      {message ? (
        <p role="status" className="notice">
          {message}
        </p>
      ) : null}
      {items.length ? (
        <ul className="grid gap-4 grid-cols-1 sm:grid-cols-2">
          {items.map((item, index) => {
            const src = item.preview ?? item.media?.thumbUrl ?? item.media?.url ?? null;
            return (
              <li key={item.key} className="card bg-white p-3 space-y-3">
                <div className="relative overflow-hidden border-[3px] border-ink bg-cream aspect-[4/3]">
                  {src ? <img src={src} alt={item.media?.alt ?? ""} className="h-full w-full object-cover" /> : null}
                  {item.progress !== null ? (
                    <div className="absolute inset-x-0 bottom-0 bg-white border-t-[3px] border-ink p-2">
                      <div className="h-3 border-2 border-ink bg-cream" role="progressbar" aria-label="Uploading photo" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(item.progress * 100)}>
                        <div className="h-full bg-blue" style={{ width: `${Math.round(item.progress * 100)}%` }} />
                      </div>
                    </div>
                  ) : null}
                </div>
                {item.error ? (
                  <div className="space-y-2">
                    <p role="alert" className="notice notice-error text-sm">
                      {item.error}
                    </p>
                    {item.file ? (
                      <button type="button" className="btn btn-small" onClick={() => (queue.current = queue.current.then(() => upload(item.key, item.file!)))}>
                        Try again
                      </button>
                    ) : null}
                  </div>
                ) : null}
                {item.media ? (
                  <div>
                    <label htmlFor={`alt-${item.key}`} className="field-label text-sm">
                      Describe the photo (for screen readers)
                    </label>
                    <input
                      id={`alt-${item.key}`}
                      className="input"
                      defaultValue={item.media.alt}
                      maxLength={LIMITS.altChars}
                      onBlur={(e) => saveAlt(item, e.target.value.trim())}
                    />
                  </div>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn btn-small btn-icon" onClick={() => move(index, -1)} disabled={index === 0} aria-label={`Move photo ${index + 1} earlier`}>
                    <ArrowLeftIcon size={18} />
                  </button>
                  <button type="button" className="btn btn-small btn-icon" onClick={() => move(index, 1)} disabled={index === items.length - 1} aria-label={`Move photo ${index + 1} later`}>
                    <ArrowRightIcon size={18} />
                  </button>
                  <button type="button" className="btn btn-small btn-danger ml-auto" onClick={() => remove(item)} disabled={item.progress !== null}>
                    <TrashIcon size={18} /> Remove
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
