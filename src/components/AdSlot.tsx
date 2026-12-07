import { ADSENSE_CLIENT } from "@/lib/site";

type AdSlotProps = {
  /** Where the slot sits, used to name the AdSense unit later. */
  name: string;
  className?: string;
};

/**
 * Reserved ad position for content pages only. Never place this on /watch:
 * YouTube API policy (III.G.1.d) forbids ads on pages that are mostly YouTube
 * content.
 *
 * Renders nothing until NEXT_PUBLIC_ADSENSE_CLIENT is set; in development it
 * shows a dashed outline so the layout can be checked.
 */
export function AdSlot({ name, className }: AdSlotProps) {
  if (!ADSENSE_CLIENT) {
    if (process.env.NODE_ENV !== "development") return null;
    return (
      <div
        className={`flex h-24 items-center justify-center rounded-lg border border-dashed border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-600 ${className ?? ""}`}
      >
        Ad slot | {name}
      </div>
    );
  }
  // The AdSense script and <ins> unit are added once the account is approved.
  return <div className={className} data-ad-slot-name={name} />;
}
