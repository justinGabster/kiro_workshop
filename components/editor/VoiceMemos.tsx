"use client";

import { useEffect, useRef, useState } from "react";
import { attachAudio, discardUploads, prepareUpload, removeMedia } from "@/app/journal/actions";
import { MicIcon, PauseIcon, PlayIcon, StopIcon, TrashIcon, UploadIcon } from "@/components/icons";
import { AudioPlayer } from "@/components/journal/AudioPlayer";
import { canRecord, pickRecordingType, readDuration } from "@/lib/client/audio";
import { uploadToSignedUrl } from "@/lib/client/upload";
import { AUDIO_ACCEPT, formatBytes, formatDuration, LIMITS, normalizeAudioType } from "@/lib/media";
import type { AudioMedia } from "@/lib/types";

type Phase = "idle" | "starting" | "recording" | "paused" | "review" | "saving";
type MicProblem = "denied" | "missing" | "unsupported" | null;

export function VoiceMemos({
  initial,
  ensureEntry,
  open,
  onClose,
}: {
  initial: AudioMedia[];
  ensureEntry: () => Promise<string | null>;
  open: boolean;
  onClose: () => void;
}) {
  const [memos, setMemos] = useState<AudioMedia[]>(initial);
  const [phase, setPhase] = useState<Phase>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [take, setTake] = useState<{ blob: Blob; url: string; duration: number; type: string } | null>(null);
  const [problem, setProblem] = useState<MicProblem>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);

  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const bytes = useRef(0);
  const clock = useRef({ startedAt: 0, banked: 0 });
  const ticker = useRef<number | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const full = memos.length >= LIMITS.audioPerEntry;

  const stopTicker = () => {
    if (ticker.current) window.clearInterval(ticker.current);
    ticker.current = null;
  };
  const currentSeconds = () =>
    (clock.current.banked + (clock.current.startedAt ? performance.now() - clock.current.startedAt : 0)) / 1000;
  const releaseMic = () => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  };

  useEffect(
    () => () => {
      stopTicker();
      releaseMic();
    },
    [],
  );

  async function start() {
    setError(null);
    setProblem(null);
    if (!canRecord()) return setProblem("unsupported");
    setPhase("starting");
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
    } catch (e) {
      setPhase("idle");
      const name = e instanceof DOMException ? e.name : "";
      return setProblem(name === "NotFoundError" || name === "OverconstrainedError" ? "missing" : "denied");
    }

    const type = pickRecordingType();
    const rec = new MediaRecorder(stream.current, type ? { mimeType: type, audioBitsPerSecond: 96_000 } : undefined);
    chunks.current = [];
    bytes.current = 0;
    rec.ondataavailable = (event) => {
      if (event.data.size) {
        chunks.current.push(event.data);
        bytes.current += event.data.size;
        if (bytes.current > LIMITS.audioBytes - 256 * 1024 && rec.state !== "inactive") rec.stop();
      }
    };
    rec.onstop = () => {
      stopTicker();
      releaseMic();
      const duration = Math.min(currentSeconds(), LIMITS.audioSeconds);
      clock.current = { startedAt: 0, banked: 0 };
      const mime = normalizeAudioType(rec.mimeType || type) ?? "audio/webm";
      const blob = new Blob(chunks.current, { type: mime });
      setTake({ blob, url: URL.createObjectURL(blob), duration, type: mime });
      setPhase("review");
    };
    recorder.current = rec;
    rec.start(1000);
    clock.current = { startedAt: performance.now(), banked: 0 };
    setElapsed(0);
    setPhase("recording");
    ticker.current = window.setInterval(() => {
      const seconds = currentSeconds();
      setElapsed(seconds);
      if (seconds >= LIMITS.audioSeconds && rec.state !== "inactive") rec.stop();
    }, 250);
  }

  function pause() {
    const rec = recorder.current;
    if (rec?.state !== "recording") return;
    rec.pause();
    clock.current = { startedAt: 0, banked: clock.current.banked + performance.now() - clock.current.startedAt };
    setPhase("paused");
  }

  function resume() {
    const rec = recorder.current;
    if (rec?.state !== "paused") return;
    rec.resume();
    clock.current = { ...clock.current, startedAt: performance.now() };
    setPhase("recording");
  }

  function stop() {
    const rec = recorder.current;
    if (rec && rec.state !== "inactive") rec.stop();
  }

  function discard() {
    if (take) URL.revokeObjectURL(take.url);
    setTake(null);
    setPhase("idle");
    setError(null);
  }

  async function save(blob: Blob, type: string, duration: number) {
    setError(null);
    setPhase("saving");
    setProgress(0);
    const finish = (message: string) => {
      setError(message);
      setProgress(null);
      setPhase(take ? "review" : "idle");
    };

    const entryId = await ensureEntry();
    if (!entryId) return finish("The entry couldn't be created. Try again.");
    const targets = await prepareUpload({ entryId, kind: "audio", files: [{ type, size: blob.size, role: "main" }] }).catch(() => null);
    if (!targets?.ok) return finish(targets?.error ?? "Couldn't start the upload. Check your connection.");
    const target = targets.data[0];
    try {
      await uploadToSignedUrl(target.signedUrl, blob, setProgress);
    } catch (e) {
      void discardUploads(entryId, "audio", [target.path]).catch(() => null);
      return finish(e instanceof Error ? e.message : "The upload failed.");
    }
    const saved = await attachAudio({ entryId, path: target.path, mimeType: type, size: blob.size, durationSec: Math.max(0.5, duration) }).catch(() => null);
    if (!saved?.ok) return finish(saved?.error ?? "Couldn't save the voice memo.");

    setMemos((list) => [...list, saved.data]);
    if (take) URL.revokeObjectURL(take.url);
    setTake(null);
    setProgress(null);
    setPhase("idle");
    onClose();
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    const type = normalizeAudioType(file.type, file.name);
    if (!type) return setError("Use an MP3, M4A, WebM, OGG or WAV file.");
    if (file.size > LIMITS.audioBytes) return setError(`Voice memos can be up to 15 MB. That file is ${formatBytes(file.size)}.`);
    const duration = await readDuration(file);
    if (duration === null) return setError("This browser can't play that file, so it can't be added.");
    if (duration > LIMITS.audioSeconds + 1) return setError(`Voice memos can be up to 5 minutes. That one is ${formatDuration(duration)}.`);
    await save(file, type, duration);
  }

  async function remove(memo: AudioMedia) {
    const result = await removeMedia(memo.id).catch(() => null);
    if (!result?.ok) return setError(result?.error ?? "Couldn't remove the memo.");
    setMemos((list) => list.filter((m) => m.id !== memo.id));
  }

  const recording = phase === "recording" || phase === "paused";

  return (
    <section aria-labelledby="memos-title" className="space-y-3">
      <input
        ref={fileInput}
        type="file"
        accept={AUDIO_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          void onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {memos.length || open ? (
        <h2 id="memos-title" className="tag">
          <MicIcon size={16} /> Voice memos · {memos.length}/{LIMITS.audioPerEntry}
        </h2>
      ) : (
        <h2 id="memos-title" className="sr-only">
          Voice memos
        </h2>
      )}

      {memos.length ? (
        <ul className="space-y-3">
          {memos.map((memo, i) => (
            <li key={memo.id} className="card bg-white p-3 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <AudioPlayer src={memo.url} durationSec={memo.durationSec} label={`voice memo ${i + 1}`} />
              </div>
              <button type="button" className="btn btn-danger btn-icon shrink-0" onClick={() => remove(memo)} aria-label={`Remove voice memo ${i + 1}`}>
                <TrashIcon size={18} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {open ? (
        <div className="card bg-yellow p-4 sm:p-5 space-y-4">
          {full ? (
            <p className="font-semibold">This entry has {LIMITS.audioPerEntry} voice memos, the most it can hold.</p>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <p className="font-display text-xl uppercase">
                  {phase === "recording" ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="rec-dot inline-block w-3.5 h-3.5 bg-red border-2 border-ink" aria-hidden="true" /> Recording
                    </span>
                  ) : phase === "paused" ? (
                    "Paused"
                  ) : phase === "review" ? (
                    "Listen back"
                  ) : phase === "saving" ? (
                    "Saving…"
                  ) : (
                    "Record a voice memo"
                  )}
                </p>
                <p className="meta text-lg tabular-nums" aria-live="off">
                  {formatDuration(recording ? elapsed : (take?.duration ?? 0))} / {formatDuration(LIMITS.audioSeconds)}
                </p>
              </div>

              {phase === "idle" || phase === "starting" ? (
                <div className="flex flex-wrap gap-3">
                  <button type="button" className="btn btn-primary" onClick={start} disabled={phase === "starting"}>
                    <MicIcon /> {phase === "starting" ? "Waiting for the microphone…" : "Start recording"}
                  </button>
                  <button type="button" className="btn" onClick={() => fileInput.current?.click()}>
                    <UploadIcon /> Upload an audio file
                  </button>
                  <button type="button" className="btn btn-small" onClick={onClose}>
                    Close
                  </button>
                </div>
              ) : null}

              {recording ? (
                <div className="flex flex-wrap gap-3">
                  {phase === "recording" ? (
                    <button type="button" className="btn" onClick={pause}>
                      <PauseIcon /> Pause
                    </button>
                  ) : (
                    <button type="button" className="btn" onClick={resume}>
                      <PlayIcon /> Resume
                    </button>
                  )}
                  <button type="button" className="btn btn-primary" onClick={stop}>
                    <StopIcon /> Stop
                  </button>
                </div>
              ) : null}

              {(phase === "review" || phase === "saving") && take ? (
                <div className="space-y-3">
                  <div className="card bg-white p-3">
                    <AudioPlayer src={take.url} durationSec={take.duration} label="new recording" />
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <button type="button" className="btn btn-primary" onClick={() => save(take.blob, take.type, take.duration)} disabled={phase === "saving"}>
                      {phase === "saving" ? `Saving… ${Math.round((progress ?? 0) * 100)}%` : "Save memo"}
                    </button>
                    <button type="button" className="btn" onClick={discard} disabled={phase === "saving"}>
                      Discard
                    </button>
                  </div>
                </div>
              ) : null}

              {phase === "saving" && !take ? <p className="meta">Uploading… {Math.round((progress ?? 0) * 100)}%</p> : null}

              {problem ? (
                <div role="alert" className="notice bg-white space-y-2">
                  {problem === "denied" ? (
                    <>
                      <p className="font-bold">The microphone is blocked for this site.</p>
                      <p>
                        To turn it on: tap the icon left of the address bar and allow the microphone. On iPhone, open
                        Settings, then Safari, then Microphone, and choose Allow. Then press Start recording again.
                      </p>
                    </>
                  ) : problem === "missing" ? (
                    <p>No microphone was found. Plug one in, or upload an audio file instead.</p>
                  ) : (
                    <p>This browser can&apos;t record audio. Upload an audio file instead.</p>
                  )}
                  <button type="button" className="btn btn-small" onClick={() => fileInput.current?.click()}>
                    <UploadIcon size={18} /> Upload an audio file
                  </button>
                </div>
              ) : null}
            </>
          )}
          {error ? (
            <p role="alert" className="notice notice-error">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
