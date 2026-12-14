// Shapes sent from the server to the UI. Kept to what the screens render.

import type { SpotifyType } from "@/lib/spotify";

export type EntryData = {
  id: string;
  title: string;
  body: string;
  entryDate: string;
  updatedAt: string;
};

export type ImageMedia = {
  kind: "image";
  id: string;
  url: string | null;
  thumbUrl: string | null;
  width: number;
  height: number;
  alt: string;
};

export type AudioMedia = {
  kind: "audio";
  id: string;
  url: string | null;
  mimeType: string;
  durationSec: number;
};

export type SpotifyMedia = {
  kind: "spotify";
  id: string;
  spotifyType: SpotifyType;
  spotifyId: string;
  spotifyUrl: string;
  title: string | null;
  thumbnailUrl: string | null;
};

export type MediaData = ImageMedia | AudioMedia | SpotifyMedia;

export type TimelineEntry = {
  id: string;
  title: string;
  excerpt: string;
  entryDate: string;
  createdAt: string;
  photoCount: number;
  audioCount: number;
  songCount: number;
  songTitle: string | null;
  cover: { url: string; alt: string; width: number; height: number } | null;
};

export type TimelineFilters = {
  q: string;
  kind: "" | "image" | "audio" | "spotify";
  from: string;
  to: string;
};

export type TimelineCursor = { entryDate: string; createdAt: string };

export type TimelinePage = { entries: TimelineEntry[]; nextCursor: TimelineCursor | null };
