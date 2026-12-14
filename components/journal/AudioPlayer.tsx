"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PauseIcon, PlayIcon } from "@/components/icons";
import { formatDuration } from "@/lib/media";

// Voice memo player: play/pause, a scrubber and the time. The saved length is shown before
// playback because recorded WebM files often report no duration until fully read.
export function AudioPlayer({ src, durationSec, label }: { src: string | null; durationSec: number; label: string }) {
  const router = useRouter();
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(durationSec);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = audio.current;
    if (!el) return;
    const onTime = () => setTime(el.currentTime);
    const onMeta = () => {
      if (Number.isFinite(el.duration) && el.duration > 0) setDuration(el.duration);
    };
    const onEnd = () => setPlaying(false);
    const onPause = () => setPlaying(false);
    const onPlay = () => setPlaying(true);
    el.addEventListener("timeupdate", onTime);
    el.addEventListener("durationchange", onMeta);
    el.addEventListener("loadedmetadata", onMeta);
    el.addEventListener("ended", onEnd);
    el.addEventListener("pause", onPause);
    el.addEventListener("play", onPlay);
    return () => {
      el.removeEventListener("timeupdate", onTime);
      el.removeEventListener("durationchange", onMeta);
      el.removeEventListener("loadedmetadata", onMeta);
      el.removeEventListener("ended", onEnd);
      el.removeEventListener("pause", onPause);
      el.removeEventListener("play", onPlay);
    };
  }, []);

  const toggle = async () => {
    const el = audio.current;
    if (!el) return;
    if (el.paused) {
      // Only one memo plays at a time.
      document.querySelectorAll("audio").forEach((other) => other !== el && other.pause());
      try {
        await el.play();
      } catch {
        setFailed(true);
      }
    } else {
      el.pause();
    }
  };

  const total = duration > 0 ? duration : durationSec;
  const progress = total > 0 ? Math.min(100, (time / total) * 100) : 0;

  if (!src || failed) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <p className="font-semibold">This memo&apos;s link expired.</p>
        <button type="button" className="btn btn-small" onClick={() => router.refresh()}>
          Reload to play
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <audio ref={audio} src={src} preload="metadata" onError={() => setFailed(true)} />
      <button
        type="button"
        onClick={toggle}
        className="btn btn-primary btn-icon w-14 h-14 shrink-0"
        aria-label={`${playing ? "Pause" : "Play"} ${label}`}
      >
        {playing ? <PauseIcon /> : <PlayIcon />}
      </button>
      <div className="flex-1 min-w-0">
        <input
          type="range"
          className="scrubber"
          min={0}
          max={total || 0}
          step={0.1}
          value={Math.min(time, total || 0)}
          style={{ "--progress": `${progress}%` } as React.CSSProperties}
          aria-label={`Position in ${label}`}
          aria-valuetext={`${formatDuration(time)} of ${formatDuration(total)}`}
          onChange={(e) => {
            const el = audio.current;
            const value = Number(e.target.value);
            if (el) el.currentTime = value;
            setTime(value);
          }}
        />
      </div>
      <p className="meta shrink-0 tabular-nums" aria-hidden="true">
        {formatDuration(time)} / {formatDuration(total)}
      </p>
    </div>
  );
}
