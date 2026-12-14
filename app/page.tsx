/*
  Landing page, built with the design-taste-frontend skill.
  kind: software (an app). Deal: the client's palette from the PRD (retro blue, navy, yellow, cream,
  ink) and its type (Archivo Black / Space Grotesk / Space Mono), 6px corners, flat grounds and no
  shader effect (the PRD asks for flat colour). Hero: split, the product's own entry UI in HTML.
  Moment: marquee-row (dealt by moments.mjs, kit files unchanged in /public/assets/moments), the
  last row of the entry section. Photographs: Unsplash stand-ins from the skill's library.
  Every section is one screen at 1440x900 under a fixed 72px nav.
*/
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Script from "next/script";
import { CheckIcon, LockIcon, MicIcon, MusicIcon, PauseIcon, PencilIcon, PhotoIcon, PlayIcon, TrashIcon } from "@/components/icons";
import { Logo } from "@/components/Logo";
import { SITE } from "@/lib/site";
import beach from "@/public/landing/beach.jpg";
import street from "@/public/landing/street.jpg";
import swings from "@/public/landing/swings.jpg";

export const metadata: Metadata = {
  title: `${SITE.name}: private journal for words, photos, voice memos and songs`,
  description:
    "Write a few lines, add up to 10 photos, record a voice memo and paste the Spotify song you had on. Only you can open your entries.",
};

const PRIMARY = "Start your journal";
const H2 = "font-display uppercase leading-[0.98] text-4xl sm:text-5xl lg:text-6xl";
const H3 = "font-display uppercase leading-tight text-2xl";
const SCREEN = "lg:h-svh lg:pt-[72px]";

function FakePlayer({ playing = false, time, total, progress }: { playing?: boolean; time: string; total: string; progress: number }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex w-11 h-11 shrink-0 items-center justify-center border-[3px] border-ink rounded-[6px] bg-blue text-white shadow-brutal-sm">
        {playing ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
      </span>
      <span className="relative h-3.5 min-w-0 flex-1 border-[3px] border-ink bg-white">
        <span className="absolute inset-y-0 left-0 bg-blue" style={{ width: `${progress}%` }} />
      </span>
      <span className="meta shrink-0">
        {time} / {total}
      </span>
    </div>
  );
}

function MiniCard({ date, title, tag }: { date: string; title: string; tag: React.ReactNode }) {
  return (
    <div className="card bg-white p-4">
      <p className="meta text-navy">{date}</p>
      <p className="mt-1 font-display text-lg uppercase leading-tight">{title}</p>
      <p className="mt-2 tag bg-cream text-xs">{tag}</p>
    </div>
  );
}

const FORMATS = ["Text", "JPEG", "PNG", "HEIC", "WebP", "GIF", "Voice memos", "MP3", "M4A", "Spotify tracks", "Albums", "Playlists", "Podcast episodes"];

export default function Home() {
  return (
    <>
      <header className="nav on-dark fixed inset-x-0 top-0 z-30 h-[72px] bg-blue border-b-[3px] border-ink">
        <div className="wrap relative flex h-full items-center justify-between gap-3">
          <a href="#main" className="skip-link left-0">
            Skip to content
          </a>
          <Logo href="/" />
          <nav aria-label="Main" className="flex items-center gap-2">
            <Link href="/login" className="btn btn-small">
              Log in
            </Link>
            <Link href="/signup" className="btn btn-yellow btn-small hidden sm:inline-flex">
              {PRIMARY}
            </Link>
          </nav>
        </div>
      </header>

      <main id="main" className="flex-1">
        {/* Hero: what it is, one hard fact, the main action, and the product itself. */}
        <section aria-labelledby="hero-h" className="hero on-dark bg-blue text-white pt-[72px] lg:h-svh">
          <div className="wrap h-full">
            <div className="hero-text grid h-full grid-cols-1 items-center gap-10 py-10 lg:grid-cols-12 lg:gap-6 lg:py-0">
              <div className="hero-in min-w-0 lg:col-span-6">
                <h1 id="hero-h" className="font-display text-[2.4rem] leading-[1.02] sm:text-6xl lg:text-[4.4rem]">
                  Private journal for words, photos, voice and songs
                </h1>
                <p className="mt-6 max-w-xl text-lg sm:text-xl">
                  Each entry holds your text, up to 10 photos, 5 voice memos and 3 Spotify songs that play on the page.
                  Nobody else can open it.
                </p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <Link href="/signup" className="btn btn-yellow">
                    {PRIMARY}
                  </Link>
                  <Link href="/login" className="btn">
                    Log in
                  </Link>
                </div>
              </div>

              {/* A real entry layout, drawn in HTML. */}
              <div className="hero-in hero-in-late min-w-0 lg:col-span-6 lg:col-start-7" role="img" aria-label="An entry with a beach photo, a voice memo and a song">
                <div className="card bg-cream text-ink p-4 sm:p-5 shadow-brutal-lg">
                  <p className="meta text-navy">SAT 13 DEC 2026</p>
                  <p className="mt-1 font-display text-2xl uppercase leading-tight sm:text-3xl">Beach day with the cousins</p>
                  <p className="mt-2 text-[0.95rem] leading-snug">
                    Left at six to beat the traffic. Lola found a crab the size of my palm and named it Ramon.
                  </p>
                  <Image
                    src={beach}
                    alt=""
                    priority
                    sizes="(min-width: 1024px) 600px, 92vw"
                    placeholder="blur"
                    className="mt-4 aspect-[16/9] w-full border-[3px] border-ink object-cover"
                  />
                  <div className="mt-4 grid gap-3">
                    <div className="card bg-white p-3">
                      <FakePlayer playing time="0:17" total="0:42" progress={40} />
                    </div>
                    <div className="card bg-navy text-white p-3 flex items-center gap-3">
                      <span className="flex w-11 h-11 shrink-0 items-center justify-center border-[3px] border-white bg-yellow text-ink">
                        <MusicIcon size={20} />
                      </span>
                      <span className="min-w-0">
                        <span className="block font-bold truncate">The song from the car</span>
                        <span className="meta block text-yellow">Spotify player</span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* What one entry holds; the dealt marquee closes the section as its last row. */}
        <section aria-labelledby="entry-h" className={`bg-cream border-y-[3px] border-ink ${SCREEN}`}>
          <div className="wrap flex h-full flex-col justify-center py-16 lg:py-10">
            <h2 id="entry-h" className={H2}>
              Four parts of a {SITE.name} entry
            </h2>
            <p className="mt-4 max-w-2xl text-lg">
              Write first, then attach what you have. Every entry saves itself every few seconds while you type.
            </p>

            <ul className="mt-8 grid gap-6 md:grid-cols-2 xl:grid-cols-4">
              <li className="card bg-white p-5">
                <p className="tag"><PencilIcon size={16} /> Text</p>
                <h3 className={`mt-4 ${H3}`}>Keeps up to 20,000 characters</h3>
                <p className="mt-2">Line breaks stay where you put them. Search finds any word later.</p>
                <div className="mt-5 hidden space-y-2 border-[3px] border-ink bg-cream p-4 sm:block" aria-hidden="true">
                  <span className="block h-3 w-11/12 bg-ink" />
                  <span className="block h-3 w-9/12 bg-ink" />
                  <span className="block h-3 w-10/12 bg-ink" />
                  <span className="meta mt-3 block text-navy">Saved</span>
                </div>
              </li>
              <li className="card bg-white p-5">
                <p className="tag"><PhotoIcon size={16} /> Photos</p>
                <h3 className={`mt-4 ${H3}`}>Shrinks photos before upload</h3>
                <p className="mt-2">Up to 10 per entry, resized on your phone. Tap one to see it full screen.</p>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <Image src={street} alt="" sizes="(min-width: 1280px) 320px, (min-width: 768px) 55vw, 75vw" placeholder="blur" className="aspect-square w-full border-[3px] border-ink object-cover" />
                  <Image src={swings} alt="" sizes="(min-width: 1280px) 320px, (min-width: 768px) 55vw, 75vw" placeholder="blur" className="aspect-square w-full border-[3px] border-ink object-cover" />
                </div>
              </li>
              <li className="card bg-white p-5">
                <p className="tag"><MicIcon size={16} /> Voice memos</p>
                <h3 className={`mt-4 ${H3}`}>Records voice memos in the browser</h3>
                <p className="mt-2">Up to 5 minutes each, with pause and play back before you save.</p>
                <div className="mt-5 hidden card bg-cream p-3 sm:block">
                  <FakePlayer time="0:00" total="1:58" progress={0} />
                </div>
              </li>
              <li className="card bg-white p-5">
                <p className="tag"><MusicIcon size={16} /> Songs</p>
                <h3 className={`mt-4 ${H3}`}>Plays the Spotify song on the page</h3>
                <p className="mt-2">Paste a track, album, playlist or episode link. Its title shows on the timeline.</p>
                <p className="meta mt-5 hidden break-all border-[3px] border-ink bg-cream px-3 py-2 sm:block">open.spotify.com/track/…</p>
              </li>
            </ul>

            <div data-moment="marquee-row" data-moment-opts='{"speed": 36}' className="mq-host mt-6">
              <ul className="mo-mq__track" aria-label="Formats an entry takes">
                {FORMATS.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Privacy, in facts, each with the screen it shows. */}
        <section aria-labelledby="privacy-h" className={`on-dark bg-navy text-white ${SCREEN}`}>
          <div className="wrap flex h-full flex-col justify-center py-16 lg:py-10">
            <h2 id="privacy-h" className={H2}>
              Privacy and storage
            </h2>
            <p className="mt-4 max-w-2xl text-lg">
              There is no sharing, no feed and no followers. Your account is the only one that can read your entries.
            </p>
            <ul className="mt-10 grid gap-6 md:grid-cols-3">
              <li className="card bg-white text-ink p-5">
                <p className="tag"><LockIcon size={16} /> Database</p>
                <h3 className={`mt-4 ${H3}`}>Checks the owner of every row</h3>
                <p className="mt-2">The database refuses any read or change that isn&apos;t yours, even with a copied link.</p>
                <div className="mt-5 border-[3px] border-ink bg-cream p-4" aria-hidden="true">
                  <p className="meta text-navy">/journal/4f2c…</p>
                  <p className="mt-2 font-display text-xl uppercase">Entry not found</p>
                </div>
              </li>
              <li className="card bg-white text-ink p-5">
                <p className="tag"><PhotoIcon size={16} /> Storage</p>
                <h3 className={`mt-4 ${H3}`}>Keeps files in private storage</h3>
                <p className="mt-2">Photos and memos open through links that stop working after one hour.</p>
                <div className="mt-5 border-[3px] border-ink bg-cream p-4" aria-hidden="true">
                  <p className="meta break-all">…/sign/entry-images/…?token=…</p>
                  <p className="meta mt-2 inline-flex items-center gap-1 border-2 border-ink bg-yellow px-2 font-bold">
                    <CheckIcon size={14} /> Expires in 59:12
                  </p>
                </div>
              </li>
              <li className="card bg-white text-ink p-5">
                <p className="tag"><TrashIcon size={16} /> Deleting</p>
                <h3 className={`mt-4 ${H3}`}>Deletes for good</h3>
                <p className="mt-2">Delete an entry or your whole account, and its files go with it.</p>
                <div className="mt-5 border-[3px] border-ink bg-cream p-4" aria-hidden="true">
                  <p className="font-bold">Delete this entry?</p>
                  <span className="btn btn-danger btn-small mt-3 pointer-events-none">
                    <TrashIcon size={16} /> Delete entry
                  </span>
                </div>
              </li>
            </ul>
          </div>
        </section>
      </main>

      {/* The close and the footer share the last screen: the call, then the legal row. */}
      <footer aria-labelledby="close-h" className="closing bg-yellow lg:h-svh lg:pt-[72px]">
        <div className="wrap flex h-full flex-col justify-between gap-12 pt-16 lg:pt-10">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-6 lg:flex-1">
            <div className="min-w-0 lg:col-span-6">
              <h2 id="close-h" className={H2}>
                Your {SITE.name} journal, saved as you type
              </h2>
              <p className="mt-4 max-w-xl text-lg">Sign up with an email and a password. Your first entry opens straight away.</p>
              <div className="mt-8">
                <Link href="/signup" className="btn btn-yellow">
                  {PRIMARY}
                </Link>
              </div>
            </div>
            {/* The timeline the first entries land on. */}
            <div className="min-w-0 space-y-4 lg:col-span-6 lg:col-start-7" role="img" aria-label="The timeline with entries grouped by month">
              <p className="tag shadow-brutal-sm">December 2026</p>
              <MiniCard date="Sat 13 Dec 2026" title="Beach day with the cousins" tag={<><PhotoIcon size={14} /> 4 photos</>} />
              <MiniCard date="Thu 11 Dec 2026" title="Lola's recital" tag={<><MicIcon size={14} /> 1 memo</>} />
              <MiniCard date="Mon 8 Dec 2026" title="Rainy commute" tag={<><MusicIcon size={14} /> The song from the bus</>} />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t-[3px] border-ink py-6">
            <p className="font-display uppercase">{SITE.name}</p>
            <p className="meta text-navy">Photographs via Unsplash</p>
          </div>
        </div>
      </footer>

      <Script src="/assets/moments/moments.js" type="module" strategy="afterInteractive" />
    </>
  );
}
