import { NextResponse, type NextRequest } from "next/server";
import { getUser } from "@/lib/auth";
import { NOT_SPOTIFY, resolveSpotify } from "@/lib/spotify";

// Checks a pasted Spotify link, resolves spotify.link short links and returns the oEmbed
// title and cover, so the editor can preview the song before it is attached.
export async function POST(request: NextRequest) {
  const user = await getUser();
  if (!user) return NextResponse.json({ ok: false, error: "Log in first." }, { status: 401 });

  let url: unknown;
  try {
    ({ url } = (await request.json()) as { url?: unknown });
  } catch {
    return NextResponse.json({ ok: false, error: NOT_SPOTIFY }, { status: 400 });
  }
  if (typeof url !== "string") return NextResponse.json({ ok: false, error: NOT_SPOTIFY }, { status: 400 });

  const result = await resolveSpotify(url);
  return NextResponse.json(result, {
    status: result.ok ? 200 : 422,
    headers: { "Cache-Control": "private, no-store" },
  });
}
