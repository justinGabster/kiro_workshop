# Hardpage

A private, mobile-first journal. Each entry holds text, up to 10 photos, 5 voice memos and 3 Spotify
songs that play on the entry page. Neobrutalist look: 3px ink borders, hard offset shadows, flat retro
blue and yellow.

Next.js 16 (App Router, Server Actions, `proxy.ts`) + Supabase (Auth, Postgres with RLS, private Storage).

## Run it

```bash
npm install
npm run dev          # http://localhost:3000
```

`.env.local` (not committed):

```
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
# Production only: the public site URL used in auth email links
# NEXT_PUBLIC_SITE_URL=https://your-domain
```

The secret key is never used by the app.

## Database

Schema changes live in `supabase/migrations` and are applied to the linked project
(`npx supabase link --project-ref <ref>`, then `npx supabase db push --remote`).

| Migration | What it adds |
|---|---|
| `create_profiles` | `profiles` + sign-up trigger (`private.handle_new_user`) |
| `create_entries` | `entries`, full-text `search` column, timeline and GIN indexes, `updated_at` trigger |
| `create_entry_media` | `entry_media` (image / audio / spotify), per-kind column checks, per-entry limits (10/5/3), `reorder_entry_media()` |
| `create_storage_buckets` | private `entry-images` (10 MB) and `entry-audio` (15 MB) buckets, folder policies `{user_id}/{entry_id}/…` |
| `create_list_entries_function` | `list_entries()`: one timeline page with counts, first photo, song title, search and filters |
| `create_delete_account_function` | `delete_my_account()`: deletes the caller's auth user; rows cascade |

Every table has RLS on with separate select/insert/update/delete policies for `authenticated` only.
Column grants limit updates to editable fields. After a schema change: `npx supabase gen types typescript --linked > lib/database.types.ts`.

## Supabase dashboard settings to check

- **Auth ? URL Configuration:** set Site URL to the deployed domain and add
  `https://<domain>/auth/callback` (and `http://localhost:3000/auth/callback`) to Redirect URLs.
- **Email:** the built-in mailer only sends to your Supabase team's addresses and about 2 emails an hour.
  Add custom SMTP before real users sign up.
- **Cross-device email links (recommended):** in Auth ? Email Templates, point the confirmation,
  magic link and reset links at
  `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=<signup|magiclink|recovery>&next=/journal`.
  The default `?code=` links only finish in the browser that asked for them; `/auth/callback` handles both.

## How it fits together

- `proxy.ts` refreshes the session cookie on every request (`getClaims()`), sends logged-out visitors
  to `/login?next=…` and logged-in ones from `/`, `/login`, `/signup` to `/journal`.
- Pages and Server Actions check the user again and rely on RLS for ownership.
- Uploads go straight from the browser to Storage with one-time signed upload URLs from a Server
  Action, so no Supabase client ships to the browser. Photos are resized to 2000px (plus a 640px
  thumbnail) and re-encoded as WebP or JPEG before upload, which also strips EXIF/GPS.
- Voice memos are recorded with MediaRecorder: AAC/MP4 where the browser offers it, else WebM/Opus.
  The length is saved so it shows before playback.
- Spotify links are parsed and checked on the server (`lib/spotify.ts`, `/api/spotify/resolve`); only
  `open.spotify.com` and `spotify.link` are accepted and the embed URL is rebuilt from type and id.
- The editor autosaves after 1.2s of quiet (at most 5s apart while typing) and keeps a copy in
  `localStorage` until the server has it, so a reload or a failed save loses nothing.
- Content Security Policy and other headers: `next.config.ts`.

## Landing page

Built with the `design-taste-frontend` skill. Its marquee moment files are copied unchanged into
`public/assets/moments`. Stand-in photographs in `public/landing` are from Unsplash.
