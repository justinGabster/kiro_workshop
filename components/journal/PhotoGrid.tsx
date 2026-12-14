"use client";
/* eslint-disable @next/next/no-img-element -- private Storage photos via signed URLs, resized before upload */

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeftIcon, ArrowRightIcon, CloseIcon } from "@/components/icons";
import type { ImageMedia } from "@/lib/types";

// Photo grid; tapping a photo opens it full screen with previous/next and keyboard arrows.
export function PhotoGrid({ photos }: { photos: ImageMedia[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState<number | null>(null);
  const touchStart = useRef<number | null>(null);

  const open = (i: number) => {
    setIndex(i);
    dialog.current?.showModal();
  };
  const step = useCallback(
    (delta: number) => setIndex((i) => (i === null ? i : (i + delta + photos.length) % photos.length)),
    [photos.length],
  );

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    const onClose = () => setIndex(null);
    el.addEventListener("keydown", onKey);
    el.addEventListener("close", onClose);
    return () => {
      el.removeEventListener("keydown", onKey);
      el.removeEventListener("close", onClose);
    };
  }, [step]);

  const current = index === null ? null : photos[index];
  const single = photos.length === 1;

  return (
    <>
      <ul className={`grid gap-3 ${single ? "grid-cols-1" : "grid-cols-2 sm:grid-cols-3"}`}>
        {photos.map((photo, i) => (
          <li key={photo.id}>
            <button
              type="button"
              onClick={() => open(i)}
              className="group block w-full overflow-hidden border-[3px] border-ink rounded-[6px] shadow-brutal bg-cream transition-transform duration-[120ms] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-brutal-sm"
              aria-label={`Open photo ${i + 1} of ${photos.length} full screen${photo.alt ? `: ${photo.alt}` : ""}`}
            >
              {photo.thumbUrl ? (
                <img
                  src={(single ? photo.url : photo.thumbUrl) ?? ""}
                  alt={photo.alt}
                  width={photo.width}
                  height={photo.height}
                  loading={i < 3 ? "eager" : "lazy"}
                  decoding="async"
                  className={`w-full ${single ? "h-auto max-h-[70vh] object-contain" : "aspect-square object-cover"} transition-transform duration-150 group-hover:scale-[1.02]`}
                />
              ) : (
                <span className="flex aspect-square items-center justify-center p-3 text-sm font-semibold">
                  Photo link expired. Reload the page.
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialog}
        className="lightbox on-dark"
        aria-label={current ? `Photo ${(index ?? 0) + 1} of ${photos.length}` : "Photo"}
        onTouchStart={(e) => (touchStart.current = e.touches[0]?.clientX ?? null)}
        onTouchEnd={(e) => {
          const start = touchStart.current;
          const end = e.changedTouches[0]?.clientX;
          if (start !== null && end !== undefined && Math.abs(end - start) > 50) step(end < start ? 1 : -1);
          touchStart.current = null;
        }}
      >
        {current ? (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between gap-3 p-3">
              <p className="meta">
                {(index ?? 0) + 1} / {photos.length}
              </p>
              <button type="button" className="btn btn-yellow btn-icon" onClick={() => dialog.current?.close()} aria-label="Close photo">
                <CloseIcon />
              </button>
            </div>
            <div className="relative flex min-h-0 flex-1 items-center justify-center px-3 pb-3">
              {current.url ? (
                <img src={current.url} alt={current.alt} className="max-h-full max-w-full object-contain border-[3px] border-white" />
              ) : null}
              {photos.length > 1 ? (
                <>
                  <button type="button" className="btn btn-icon absolute left-3 top-1/2 -translate-y-1/2" onClick={() => step(-1)} aria-label="Previous photo">
                    <ArrowLeftIcon />
                  </button>
                  <button type="button" className="btn btn-icon absolute right-3 top-1/2 -translate-y-1/2" onClick={() => step(1)} aria-label="Next photo">
                    <ArrowRightIcon />
                  </button>
                </>
              ) : null}
            </div>
            {current.alt ? <p className="px-4 pb-4 text-center">{current.alt}</p> : null}
          </div>
        ) : null}
      </dialog>
    </>
  );
}
