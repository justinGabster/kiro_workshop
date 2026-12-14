"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { deleteEntry } from "@/app/journal/actions";
import { TrashIcon } from "@/components/icons";

export function DeleteEntryButton({ entryId, onDeleted }: { entryId: string; onDeleted?: () => void }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      setError(null);
      const result = await deleteEntry(entryId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onDeleted?.();
      dialog.current?.close();
      router.replace("/journal?notice=deleted");
    });

  return (
    <>
      <button type="button" className="btn btn-danger" onClick={() => dialog.current?.showModal()}>
        <TrashIcon /> Delete
      </button>
      <dialog ref={dialog} className="sheet" aria-labelledby={`delete-${entryId}`}>
        <div className="p-6 space-y-4">
          <h2 id={`delete-${entryId}`} className="font-display text-2xl uppercase">
            Delete this entry?
          </h2>
          <p>The text, photos and voice memos are deleted for good. This can&apos;t be undone.</p>
          {error ? (
            <p role="alert" className="notice notice-error">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-3">
            <button type="button" className="btn btn-danger" onClick={confirm} disabled={pending}>
              {pending ? "Deleting…" : "Delete entry"}
            </button>
            <button type="button" className="btn" onClick={() => dialog.current?.close()} autoFocus>
              Keep it
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
