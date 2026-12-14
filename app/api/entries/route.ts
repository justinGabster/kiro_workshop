import { NextResponse, type NextRequest } from "next/server";
import { getUser } from "@/lib/auth";
import { listTimeline, parseFilters } from "@/lib/data";
import { isIsoDate } from "@/lib/dates";

// Next page of the timeline for infinite scroll: ?before=YYYY-MM-DD&after_created=ISO plus the filters.
export async function GET(request: NextRequest) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Log in first." }, { status: 401 });

  const params = Object.fromEntries(request.nextUrl.searchParams.entries());
  const before = params.before ?? "";
  const createdAt = params.created ?? "";
  const cursor =
    isIsoDate(before) && !Number.isNaN(Date.parse(createdAt)) ? { entryDate: before, createdAt } : null;
  if (!cursor) return NextResponse.json({ error: "Missing cursor." }, { status: 400 });

  try {
    const page = await listTimeline(parseFilters(params), cursor);
    return NextResponse.json(page, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Couldn't load more entries." }, { status: 500 });
  }
}
