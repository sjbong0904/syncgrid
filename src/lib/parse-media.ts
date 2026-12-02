import { parseYouTubeInput } from "@/lib/youtube";
import { parseTwitchInput } from "@/lib/twitch";
import type { ParsedMediaInput } from "@/lib/media";

export function parseMediaInput(input: string): ParsedMediaInput | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const twitch = parseTwitchInput(trimmed);
  if (twitch) return twitch;

  const youtube = parseYouTubeInput(trimmed);
  if (youtube) {
    return {
      provider: "youtube",
      kind: "vod",
      mediaId: youtube.videoId,
      offset: youtube.offset,
      sourceKey: `youtube:vod:${youtube.videoId}`,
    };
  }

  return null;
}

export function parseMediaInputs(raw: string): ParsedMediaInput[] {
  const tokens = raw
    .split(/[\n,]+/)
    .map((token) => token.trim())
    .filter(Boolean);
  // Also split whitespace-separated URLs on a single line
  const expanded: string[] = [];
  for (const token of tokens) {
    if (/\s/.test(token) && /https?:\/\//.test(token)) {
      expanded.push(...token.split(/\s+/).filter(Boolean));
    } else {
      expanded.push(token);
    }
  }

  const seen = new Set<string>();
  const results: ParsedMediaInput[] = [];
  for (const token of expanded) {
    const parsed = parseMediaInput(token);
    if (!parsed || seen.has(parsed.sourceKey)) continue;
    seen.add(parsed.sourceKey);
    results.push(parsed);
  }
  return results;
}
