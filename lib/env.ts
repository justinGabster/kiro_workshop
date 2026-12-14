// Public Supabase settings. Both values are safe to ship to the browser; the secret key never is.
// Each variable is read by its literal name so Next.js can inline it at build time.

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !key) {
  throw new Error(
    "Missing Supabase settings. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local.",
  );
}

export const SUPABASE_URL: string = url;
export const SUPABASE_KEY: string = key;
