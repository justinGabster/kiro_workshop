// MediaRecorder helpers. Browsers record different formats; we keep what the browser makes.
// AAC in MP4 comes first where it is offered because every browser can play it back;
// otherwise Chrome and Firefox record WebM/Opus and Safari records MP4/AAC.
const PREFERRED = ["audio/mp4;codecs=mp4a.40.2", "audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg;codecs=opus"];

export function canRecord() {
  return typeof window !== "undefined" && typeof window.MediaRecorder !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);
}

export function pickRecordingType() {
  if (!canRecord()) return "";
  return PREFERRED.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}

// Reads a file's length. Recorded WebM often reports Infinity until the browser is asked to
// seek to the end, so that trick is used before giving up.
export function readDuration(blob: Blob, timeoutMs = 8000) {
  return new Promise<number | null>((resolve) => {
    const url = URL.createObjectURL(blob);
    const audio = new Audio();
    let settled = false;
    const done = (value: number | null) => {
      if (settled) return;
      settled = true;
      audio.removeAttribute("src");
      audio.load();
      URL.revokeObjectURL(url);
      resolve(value && Number.isFinite(value) && value > 0 ? value : null);
    };
    const timer = window.setTimeout(() => done(null), timeoutMs);
    audio.preload = "metadata";
    audio.onloadedmetadata = () => {
      if (Number.isFinite(audio.duration)) {
        window.clearTimeout(timer);
        done(audio.duration);
        return;
      }
      audio.ontimeupdate = () => {
        audio.ontimeupdate = null;
        window.clearTimeout(timer);
        done(audio.duration);
      };
      audio.currentTime = 1e7;
    };
    audio.onerror = () => {
      window.clearTimeout(timer);
      done(null);
    };
    audio.src = url;
  });
}
