import "server-only";
import { headers } from "next/headers";

// The app's own origin, for links in auth emails. NEXT_PUBLIC_SITE_URL wins when set
// (use it in production). Supabase also checks every redirect against its allow-list.
export async function getOrigin() {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) return configured.replace(/\/+$/, "");
  const h = await headers();
  const origin = h.get("origin");
  if (origin) return origin;
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
