"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createEntry, saveEntry } from "@/app/journal/actions";
import { ArrowLeftIcon, CheckIcon, MicIcon, MusicIcon, PhotoIcon } from "@/components/icons";
import { DeleteEntryButton } from "@/components/journal/DeleteEntryButton";
import { PhotoManager } from "@/components/editor/PhotoManager";
import { Songs } from "@/components/editor/Songs";
import { VoiceMemos } from "@/components/editor/VoiceMemos";
import { localToday } from "@/lib/dates";
import { LIMITS } from "@/lib/media";
import type { AudioMedia, EntryData, ImageMedia, MediaData, SpotifyMedia } from "@/lib/types";

type Values = { title: string; body: string; entryDate: string };
type Status = "idle" | "dirty" | "saving" | "saved" | "error" | "offline";
type Draft = Values & { base: string | null; at: number };

const DEBOUNCE_MS = 1200;
const MAX_WAIT_MS = 5000;
const RETRY_MS = [2000, 5000, 10000, 30000];

const draftKey = (id: string | null) => `hardpage:draft:${id ?? "new"}`;
const snapshot = (v: Values) => JSON.stringify([v.title.trim(), v.body, v.entryDate]);
const noop = () => () => {};

function readDraft(id: string | null): Draft | null {
  try {
    const raw = window.localStorage.getItem(draftKey(id));
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
}
function writeDraft(id: string | null, draft: Draft) {
  try {
    window.localStorage.setItem(draftKey(id), JSON.stringify(draft));
  } catch {
    // Storage full or blocked: the server save still runs.
  }
}
function clearDraft(id: string | null) {
  try {
    window.localStorage.removeItem(draftKey(id));
  } catch {
    // ignore
  }
}

export function Editor({ entry, media }: { entry: EntryData | null; media: MediaData[] }) {
  const router = useRouter();
  // Today in the writer's own time zone; null during server render so hydration matches.
  const today = useSyncExternalStore(noop, localToday, () => null);

  const [values, setValues] = useState<Values>({
    title: entry?.title ?? "",
    body: entry?.body ?? "",
    entryDate: entry?.entryDate ?? "",
  });
  const [status, setStatus] = useState<Status>(entry ? "saved" : "idle");
  const [error, setError] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);
  const [entryId, setEntryId] = useState<string | null>(entry?.id ?? null);
  const [panel, setPanel] = useState<"none" | "voice" | "song">("none");
  const photoPicker = useRef<HTMLInputElement>(null);

  const effective = useCallback((v: Values): Values => ({ ...v, entryDate: v.entryDate || today || localToday() }), [today]);

  const idRef = useRef<string | null>(entry?.id ?? null);
  const baseRef = useRef<string | null>(entry?.updatedAt ?? null);
  const valuesRef = useRef(values);
  const savedRef = useRef(entry ? snapshot({ title: entry.title, body: entry.body, entryDate: entry.entryDate }) : snapshot({ title: "", body: "", entryDate: "" }));
  const chain = useRef<Promise<void>>(Promise.resolve());
  const debounce = useRef<number | null>(null);
  const maxWait = useRef<number | null>(null);
  const retry = useRef<{ timer: number | null; attempt: number }>({ timer: null, attempt: 0 });

  const clearTimers = () => {
    if (debounce.current) window.clearTimeout(debounce.current);
    if (maxWait.current) window.clearTimeout(maxWait.current);
    debounce.current = null;
    maxWait.current = null;
  };

  // Retries go through a ref so the save function and its retry timer don't depend on each other.
  const saveLater = useRef<() => void>(() => {});
  const scheduleRetry = useCallback(() => {
    if (retry.current.timer) return;
    const delay = RETRY_MS[Math.min(retry.current.attempt, RETRY_MS.length - 1)];
    retry.current.attempt += 1;
    retry.current.timer = window.setTimeout(() => {
      retry.current.timer = null;
      saveLater.current();
    }, delay);
  }, []);

  // One save at a time, in order. force=true creates an empty entry (needed before attaching media).
  const runSave = useCallback(
    (force = false) => {
      const task = async () => {
        const current = effective(valuesRef.current);
        const snap = snapshot(current);
        const id = idRef.current;
        const empty = !current.title.trim() && !current.body.trim();
        if (!id && empty && !force) return;
        if (id && snap === savedRef.current) {
          setStatus("saved");
          return;
        }

        setStatus("saving");
        try {
          const result = id ? await saveEntry(id, current) : await createEntry(current);
          if (!result.ok) {
            setError(result.error);
            setStatus("error");
            if (!result.error.includes("logged out")) scheduleRetry();
            return;
          }
          retry.current.attempt = 0;
          setError(null);
          savedRef.current = snap;
          baseRef.current = result.data.updatedAt;
          if (!id && "id" in result.data && typeof result.data.id === "string") {
            const newId: string = result.data.id;
            idRef.current = newId;
            setEntryId(newId);
            clearDraft(null);
            // Swap the URL so a reload reopens this entry, without remounting the editor.
            window.history.replaceState(null, "", `/journal/${newId}/edit`);
          }
          if (snapshot(effective(valuesRef.current)) === snap) {
            clearDraft(idRef.current);
            setStatus("saved");
          } else {
            setStatus("dirty");
          }
        } catch {
          setError(null);
          setStatus(typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "error");
          scheduleRetry();
        }
      };
      chain.current = chain.current.then(task, task);
      return chain.current;
    },
    [effective, scheduleRetry],
  );

  useEffect(() => {
    saveLater.current = () => void runSave();
  }, [runSave]);

  const scheduleSave = useCallback(() => {
    if (debounce.current) window.clearTimeout(debounce.current);
    debounce.current = window.setTimeout(() => {
      clearTimers();
      void runSave();
    }, DEBOUNCE_MS);
    // Keep saving every few seconds even while the writer never pauses.
    if (!maxWait.current) {
      maxWait.current = window.setTimeout(() => {
        clearTimers();
        void runSave();
      }, MAX_WAIT_MS);
    }
  }, [runSave]);

  const update = (change: Partial<Values>) => {
    const next = { ...valuesRef.current, ...change };
    valuesRef.current = next;
    setValues(next);
    setStatus("dirty");
    // The local copy is written at once, so a reload or a failed save loses nothing.
    writeDraft(idRef.current, { ...effective(next), base: baseRef.current, at: Date.now() });
    scheduleSave();
  };

  // Bring back text that was typed but never reached the server (a reload, a crash, offline).
  useEffect(() => {
    const draft = readDraft(idRef.current);
    if (!draft) return;
    const fresh = idRef.current ? draft.base === baseRef.current : true;
    const differs = snapshot(draft) !== savedRef.current && (draft.title.trim() || draft.body.trim());
    if (!fresh || !differs) {
      clearDraft(idRef.current);
      return;
    }
    const next = { title: draft.title, body: draft.body, entryDate: draft.entryDate };
    valuesRef.current = next;
    // Restoring from localStorage is syncing with an external store on mount.
    setValues(next);
    setRestored(true);
    setStatus("dirty");
    scheduleSave();
  }, [scheduleSave]);

  // Save on the way out, and warn if something is still unsaved.
  useEffect(() => {
    const pending = status === "dirty" || status === "saving" || status === "error" || status === "offline";
    const onLeave = (event: BeforeUnloadEvent) => {
      if (!pending) return;
      event.preventDefault();
    };
    const onHide = () => {
      if (document.visibilityState === "hidden" && pending) void runSave();
    };
    const onOnline = () => pending && void runSave();
    window.addEventListener("beforeunload", onLeave);
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("beforeunload", onLeave);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("online", onOnline);
    };
  }, [status, runSave]);

  useEffect(
    () => () => {
      clearTimers();
      if (retry.current.timer) window.clearTimeout(retry.current.timer);
    },
    [],
  );

  const ensureEntry = useCallback(async () => {
    if (idRef.current) return idRef.current;
    clearTimers();
    await runSave(true);
    return idRef.current;
  }, [runSave]);

  async function done() {
    clearTimers();
    await runSave();
    const id = idRef.current;
    if (id && snapshot(effective(valuesRef.current)) !== savedRef.current) return; // still unsaved: stay
    router.push(id ? `/journal/${id}` : "/journal");
  }

  const statusText: Record<Status, string> = {
    idle: "Not saved yet",
    dirty: "Unsaved changes",
    saving: "Savingâ€¦",
    saved: "Saved",
    error: error ?? "Couldn't save. Retryingâ€¦",
    offline: "Offline. Kept on this device",
  };

  const photos = media.filter((m): m is ImageMedia => m.kind === "image");
  const memos = media.filter((m): m is AudioMedia => m.kind === "audio");
  const songs = media.filter((m): m is SpotifyMedia => m.kind === "spotify");
  const dateValue = values.entryDate || today || "";
  const bodyLeft = LIMITS.bodyChars - values.body.length;

  return (
    <div className="space-y-5">
      <div className="sticky top-0 z-10 -mx-4 sm:mx-0 px-4 py-3 bg-cream border-b-[3px] sm:border-[3px] border-ink sm:rounded-[6px] flex items-center justify-between gap-3">
        <Link href={entryId ? `/journal/${entryId}` : "/journal"} className="btn btn-small btn-icon" aria-label="Back without waiting">
          <ArrowLeftIcon size={18} />
        </Link>
        <p
          role="status"
          aria-live="polite"
          className={`meta font-bold px-2 py-1 border-2 border-ink ${status === "error" ? "bg-red" : status === "saved" ? "bg-white" : "bg-yellow"}`}
        >
          {status === "saved" ? <CheckIcon size={14} className="inline -mt-0.5 mr-1" /> : null}
          {statusText[status]}
        </p>
        <button type="button" className="btn btn-primary btn-small" onClick={done}>
          Done
        </button>
      </div>

      <h1 className="sr-only">{entry ? "Edit entry" : "New entry"}</h1>

      {restored ? (
        <p role="status" className="notice">
          We brought back text that hadn&apos;t been saved yet. It&apos;s saving now.
        </p>
      ) : null}

      <div className="card bg-white p-4 sm:p-6 space-y-4">
        <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
          <div>
            <label htmlFor="entry-date" className="field-label">
              Date
            </label>
            <input
              id="entry-date"
              type="date"
              className="input meta"
              value={dateValue}
              max="9999-12-31"
              onChange={(e) => e.target.value && update({ entryDate: e.target.value })}
              required
            />
          </div>
          <div>
            <label htmlFor="entry-title" className="field-label">
              Title <span className="font-normal text-navy">(optional)</span>
            </label>
            <input
              id="entry-title"
              className="input font-display uppercase text-lg"
              value={values.title}
              maxLength={LIMITS.titleChars}
              onChange={(e) => update({ title: e.target.value })}
              autoComplete="off"
            />
          </div>
        </div>
        <div>
          <label htmlFor="entry-body" className="field-label">
            What happened?
          </label>
          <textarea
            id="entry-body"
            className="input"
            value={values.body}
            maxLength={LIMITS.bodyChars}
            onChange={(e) => update({ body: e.target.value })}
            autoFocus={!entry}
            aria-describedby="body-count"
          />
          <p id="body-count" className={`meta mt-1 text-right ${bodyLeft < 1000 ? "font-bold" : "text-navy"}`}>
            {bodyLeft < 1000 ? `${bodyLeft.toLocaleString("en")} characters left` : `${values.body.length.toLocaleString("en")} characters`}
          </p>
        </div>
      </div>

      <div role="toolbar" aria-label="Attach" className="grid grid-cols-3 gap-3">
        <button type="button" className="btn btn-yellow flex-col sm:flex-row min-h-16" onClick={() => photoPicker.current?.click()}>
          <PhotoIcon /> Photo
        </button>
        <button
          type="button"
          className="btn btn-yellow flex-col sm:flex-row min-h-16"
          aria-expanded={panel === "voice"}
          onClick={() => setPanel(panel === "voice" ? "none" : "voice")}
        >
          <MicIcon /> Record voice
        </button>
        <button
          type="button"
          className="btn btn-yellow flex-col sm:flex-row min-h-16"
          aria-expanded={panel === "song"}
          onClick={() => setPanel(panel === "song" ? "none" : "song")}
        >
          <MusicIcon /> Add song
        </button>
      </div>

      <PhotoManager initial={photos} ensureEntry={ensureEntry} pickerRef={photoPicker} />
      <VoiceMemos initial={memos} ensureEntry={ensureEntry} open={panel === "voice"} onClose={() => setPanel("none")} />
      <Songs initial={songs} ensureEntry={ensureEntry} open={panel === "song"} onClose={() => setPanel("none")} />

      {entryId ? (
        <div className="pt-6 border-t-[3px] border-ink border-dashed flex justify-end">
          <DeleteEntryButton entryId={entryId} onDeleted={() => clearDraft(entryId)} />
        </div>
      ) : null}
    </div>
  );
}
