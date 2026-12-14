import Link from "next/link";
import { Logo } from "@/components/Logo";

export function AppHeader({ current }: { current: "journal" | "settings" }) {
  const item = (href: string, label: string, active: boolean) => (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`inline-flex items-center min-h-11 px-3 font-bold border-[3px] border-ink rounded-[6px] ${
        active ? "bg-yellow text-ink shadow-brutal-sm" : "bg-blue text-white border-transparent hover:border-ink hover:bg-white hover:text-ink"
      }`}
    >
      {label}
    </Link>
  );
  return (
    <header className="on-dark relative bg-blue border-b-[3px] border-ink">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
        <Logo href="/journal" />
        <nav aria-label="Main" className="flex gap-2">
          {item("/journal", "Journal", current === "journal")}
          {item("/settings", "Settings", current === "settings")}
        </nav>
      </div>
    </header>
  );
}
