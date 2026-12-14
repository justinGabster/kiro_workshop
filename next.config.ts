import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// The Supabase project origin, for Storage signed URLs, uploads and the Auth API.
const supabaseOrigin = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin;
  } catch {
    return "";
  }
})();

/*
  Content Security Policy.
  - Spotify players are the only frames allowed.
  - Photos and voice memos load from the Supabase Storage origin (signed URLs) and from blob: previews.
  - Song covers saved from Spotify oEmbed come from Spotify's image CDNs.
  - Scripts keep 'unsafe-inline' because Next.js inlines its bootstrap scripts; a nonce would force
    every page to render dynamically. Entry text is always rendered as escaped text, never as HTML.
*/
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' blob: data: ${supabaseOrigin} https://i.scdn.co https://*.spotifycdn.com`,
  `media-src 'self' blob: ${supabaseOrigin}`,
  `connect-src 'self' ${supabaseOrigin}${isDev ? " ws: wss:" : ""}`,
  "frame-src https://open.spotify.com",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // A stray package-lock.json in the home folder made Next guess the wrong workspace root.
  turbopack: { root: __dirname },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
        ],
      },
    ];
  },
};

export default nextConfig;
