import { AppHeader } from "@/components/AppHeader";
import { requireUser } from "@/lib/auth";

export default async function JournalLayout({ children }: { children: React.ReactNode }) {
  await requireUser("/journal");
  return (
    <>
      <AppHeader current="journal" />
      <main id="main" className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 pt-6 pb-28">
        {children}
      </main>
    </>
  );
}
