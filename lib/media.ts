// Limits and file types shared by the browser and the server. The database and the
// Storage buckets enforce the same limits, so these checks are for friendly errors.

export const LIMITS = {
  imagesPerEntry: 10,
  audioPerEntry: 5,
  songsPerEntry: 3,
  imageBytes: 10 * 1024 * 1024,
  imageSourceBytes: 40 * 1024 * 1024, // largest original we try to compress in the browser
  imageMaxEdge: 2000,
  thumbMaxEdge: 640,
  audioBytes: 15 * 1024 * 1024,
  audioSeconds: 300,
  titleChars: 120,
  bodyChars: 20000,
  altChars: 300,
  signedUrlSeconds: 60 * 60,
} as const;

export const BUCKETS = { image: "entry-images", audio: "entry-audio" } as const;
export type UploadKind = keyof typeof BUCKETS;

// Stored image types (after compression) and their file extensions.
export const IMAGE_TYPES: Record<string, string> = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
};

// Types the photo picker accepts. HEIC works where the browser can decode it (Safari).
export const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,.heic,.heif";

export const AUDIO_TYPES: Record<string, string> = {
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "audio/mpeg": "mp3",
  "audio/aac": "aac",
  "audio/wav": "wav",
};

export const AUDIO_ACCEPT = "audio/mpeg,audio/mp4,audio/x-m4a,audio/webm,audio/ogg,audio/wav,audio/x-wav,audio/aac,.mp3,.m4a,.webm,.ogg,.oga,.wav,.aac";

const AUDIO_ALIASES: Record<string, string> = {
  "audio/x-m4a": "audio/mp4",
  "audio/m4a": "audio/mp4",
  "audio/mp3": "audio/mpeg",
  "audio/x-wav": "audio/wav",
  "audio/wave": "audio/wav",
  "audio/vnd.wave": "audio/wav",
  "video/webm": "audio/webm",
  "video/mp4": "audio/mp4",
  "application/ogg": "audio/ogg",
};

const AUDIO_BY_EXTENSION: Record<string, string> = {
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  mp4: "audio/mp4",
  aac: "audio/aac",
  webm: "audio/webm",
  ogg: "audio/ogg",
  oga: "audio/ogg",
  opus: "audio/ogg",
  wav: "audio/wav",
};

// Storage compares the bare type, so "audio/webm;codecs=opus" must become "audio/webm".
export function normalizeAudioType(type: string, fileName = ""): string | null {
  const base = type.split(";")[0].trim().toLowerCase();
  const mapped = AUDIO_ALIASES[base] ?? base;
  if (AUDIO_TYPES[mapped]) return mapped;
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  return AUDIO_BY_EXTENSION[ext] ?? null;
}

export function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDuration(totalSeconds: number) {
  const s = Math.max(0, Math.round(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
