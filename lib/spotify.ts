// Spotify link parsing and lookup. Only open.spotify.com and spotify.link are accepted,
// and the embed URL is always rebuilt from the parsed type and id, never from the pasted text.

export const SPOTIFY_TYPES = ["track", "album", "playlist", "episode"] as const;
export type SpotifyType = (typeof SPOTIFY_TYPES)[number];

export type SpotifyRef = { type: SpotifyType; id: string; url: string };
export type SpotifyItem = SpotifyRef & { title: string | null; thumbnailUrl: string | null };

const ID = /^[A-Za-z0-9]{22}$/;
const SHORT_HOSTS = new Set(["spotify.link", "spotify.app.link"]);
const EMBEDDED_LINK = /https:\/\/open\.spotify\.com\/(?:intl-[a-z]{2}(?:-[a-z]{2})?\/)?(track|album|playlist|episode)\/([A-Za-z0-9]{22})/i;

export const NOT_SPOTIFY = "That doesn't look like a Spotify link.";

function toUrl(raw: string): URL | null {
  const text = raw.trim();
  if (!text || text.length > 500) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.username || url.password || url.port) return null;
    return url;
  } catch {
    return null;
  }
}

export function canonicalUrl(type: SpotifyType, id: string) {
  return `https://open.spotify.com/${type}/${id}`;
}

export function embedUrl(type: SpotifyType, id: string) {
  return `https://open.spotify.com/embed/${type}/${id}`;
}

// open.spotify.com/{intl-xx/}{embed/}{type}/{id}?si=...  ->  { type, id }
export function parseSpotifyUrl(raw: string): SpotifyRef | "short" | null {
  const url = toUrl(raw);
  if (!url) return null;
  const host = url.hostname.toLowerCase();
  if (SHORT_HOSTS.has(host)) return /^\/[A-Za-z0-9_-]{4,40}\/?$/.test(url.pathname) ? "short" : null;
  if (host !== "open.spotify.com") return null;

  const parts = url.pathname.split("/").filter(Boolean);
  if (parts[0] && /^intl-[a-z]{2}(-[a-z]{2})?$/i.test(parts[0])) parts.shift();
  if (parts[0] === "embed") parts.shift();
  if (parts.length !== 2) return null;

  const [type, id] = parts;
  if (!(SPOTIFY_TYPES as readonly string[]).includes(type) || !ID.test(id)) return null;
  return { type: type as SpotifyType, id, url: canonicalUrl(type as SpotifyType, id) };
}

async function fetchWithTimeout(url: string, init: RequestInit = {}, ms = 5000) {
  return fetch(url, { ...init, signal: AbortSignal.timeout(ms), cache: "no-store" });
}

// spotify.link short links redirect through spotify.app.link to open.spotify.com.
// Only those hosts are ever fetched, over HTTPS, with a hop limit and a timeout.
async function resolveShortLink(raw: string): Promise<SpotifyRef | null> {
  let current = toUrl(raw);
  for (let hop = 0; current && hop < 5; hop++) {
    if (current.protocol !== "https:" && SHORT_HOSTS.has(current.hostname)) current.protocol = "https:";
    if (current.protocol !== "https:") return null;
    const host = current.hostname.toLowerCase();
    if (host === "open.spotify.com") {
      const parsed = parseSpotifyUrl(current.toString());
      return parsed && parsed !== "short" ? parsed : null;
    }
    if (!SHORT_HOSTS.has(host)) return null;

    const res = await fetchWithTimeout(current.toString(), {
      redirect: "manual",
      headers: { "user-agent": "Mozilla/5.0 (compatible; JournalLinkResolver/1.0)" },
    });
    const location = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && location) {
      current = new URL(location, current);
      continue;
    }
    if (res.ok) {
      // Branch's landing page holds the destination link in its HTML.
      const html = (await res.text()).slice(0, 200_000);
      const match = html.match(EMBEDDED_LINK);
      return match ? { type: match[1].toLowerCase() as SpotifyType, id: match[2], url: canonicalUrl(match[1].toLowerCase() as SpotifyType, match[2]) } : null;
    }
    return null;
  }
  return null;
}

const THUMB_HOSTS = /^(i\.scdn\.co|[a-z0-9-]+\.spotifycdn\.com)$/i;

async function fetchOEmbed(ref: SpotifyRef): Promise<{ title: string | null; thumbnailUrl: string | null }> {
  try {
    const res = await fetchWithTimeout(`https://open.spotify.com/oembed?url=${encodeURIComponent(ref.url)}`);
    if (!res.ok) return { title: null, thumbnailUrl: null };
    const data = (await res.json()) as { title?: unknown; thumbnail_url?: unknown };
    const title = typeof data.title === "string" ? data.title.trim().slice(0, 300) || null : null;
    let thumbnailUrl: string | null = null;
    if (typeof data.thumbnail_url === "string") {
      try {
        const u = new URL(data.thumbnail_url);
        if (u.protocol === "https:" && THUMB_HOSTS.test(u.hostname)) thumbnailUrl = u.toString();
      } catch {
        thumbnailUrl = null;
      }
    }
    return { title, thumbnailUrl };
  } catch {
    return { title: null, thumbnailUrl: null };
  }
}

export type ResolveResult = { ok: true; item: SpotifyItem } | { ok: false; error: string };

// Server only: parse, follow a short link if needed, then read the title and cover from oEmbed.
export async function resolveSpotify(raw: string): Promise<ResolveResult> {
  const parsed = parseSpotifyUrl(raw);
  if (!parsed) return { ok: false, error: NOT_SPOTIFY };

  let ref: SpotifyRef | null = parsed === "short" ? null : parsed;
  if (parsed === "short") {
    try {
      ref = await resolveShortLink(raw);
    } catch {
      ref = null;
    }
    if (!ref) return { ok: false, error: "That short link didn't lead to a Spotify song, album, playlist or episode." };
  }
  if (!ref) return { ok: false, error: NOT_SPOTIFY };

  const meta = await fetchOEmbed(ref);
  return { ok: true, item: { ...ref, ...meta } };
}

export function embedHeight(type: SpotifyType) {
  return type === "track" || type === "episode" ? 152 : 352;
}
