import { Logo } from "@/components/Logo";
import { SITE } from "@/lib/site";

// Auth screens: a big blue panel with the logo, and a yellow card holding the form.
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex-1 grid lg:grid-cols-2">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <section className="on-dark bg-blue text-white border-b-[3px] lg:border-b-0 lg:border-r-[3px] border-ink px-5 pt-8 pb-16 sm:px-10 lg:p-16 flex flex-col justify-between gap-10">
        <Logo size="lg" />
        <div className="max-w-md">
          <p className="font-display text-3xl sm:text-5xl leading-[1.05] uppercase">
            Keep the day: the words, the photos, the voice note and the song.
          </p>
          <p className="mt-4 text-lg text-white">{SITE.tagline} Only you can open it.</p>
        </div>
      </section>
      <main id="main" className="px-5 sm:px-10 lg:p-16 -mt-10 lg:mt-0 pb-12 flex items-start lg:items-center justify-center">
        <div className="w-full max-w-md card bg-yellow p-6 sm:p-8">{children}</div>
      </main>
    </div>
  );
}
