import { embedHeight, embedUrl, type SpotifyType } from "@/lib/spotify";

// The only place a Spotify player is drawn. The src is rebuilt from the saved type and id.
export function SpotifyEmbed({ type, id, title }: { type: SpotifyType; id: string; title: string | null }) {
  return (
    <iframe
      src={embedUrl(type, id)}
      title={`Spotify player: ${title ?? type}`}
      width="100%"
      height={embedHeight(type)}
      loading="lazy"
      allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
      className="block w-full rounded-[12px] bg-navy"
    />
  );
}
