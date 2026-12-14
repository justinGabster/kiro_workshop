import Link from "next/link";
import { SITE } from "@/lib/site";

// Wordmark: the name in the display face on a yellow block with a hard shadow.
export function Logo({ href = "/", size = "md" }: { href?: string; size?: "md" | "lg" }) {
  const text = size === "lg" ? "text-4xl sm:text-5xl px-4 py-2" : "text-xl px-2.5 py-1";
  return (
    <Link
      href={href}
      className={`inline-block font-display uppercase tracking-tight bg-yellow text-ink border-[3px] border-ink shadow-brutal ${text}`}
    >
      {SITE.name}
    </Link>
  );
}
