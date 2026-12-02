import { ImageResponse } from "next/og";
import { decodeShareParams, type SharedState } from "@/lib/share-url";
import {
  SITE_NAME,
  shareDescription,
  shareTitle,
  sourceName,
} from "@/lib/share-summary";

const WIDTH = 1200;
const HEIGHT = 630;
const MAX_TILES = 6;
const FETCH_TIMEOUT_MS = 3000;

async function fetchWithTimeout(url: string): Promise<Response | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    return res.ok ? res : null;
  } catch {
    return null;
  }
}

/** Thumbnail as a data URL (failed fetches are just skipped). */
async function fetchThumb(url: string): Promise<string | null> {
  const res = await fetchWithTimeout(url);
  if (!res) return null;
  const buffer = Buffer.from(await res.arrayBuffer());
  return `data:image/jpeg;base64,${buffer.toString("base64")}`;
}

/**
 * The default OG font has no Hangul, so load Noto Sans KR subset to exactly
 * the characters we draw. Falls back to the default font when offline.
 */
async function loadKoreanFont(text: string): Promise<ArrayBuffer | null> {
  const unique = [...new Set(text)].join("");
  const css = await fetchWithTimeout(
    `https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@700&text=${encodeURIComponent(unique)}`,
  );
  if (!css) return null;
  const match = (await css.text()).match(
    /src: url\((.+?)\) format\('(opentype|truetype)'\)/,
  );
  if (!match) return null;
  const font = await fetchWithTimeout(match[1]);
  return font ? font.arrayBuffer() : null;
}

function tileColumns(count: number): number {
  if (count <= 1) return 1;
  if (count <= 4) return 2;
  return 3;
}

function Card({
  state,
  thumbs,
}: {
  state: SharedState;
  thumbs: Array<string | null>;
}) {
  const shown = state.sources.slice(0, MAX_TILES);
  const cols = tileColumns(shown.length);
  const rows = Math.ceil(shown.length / cols);
  const gap = 8;
  const gridTop = 112;
  const gridH = HEIGHT - gridTop - 24;
  const gridW = WIDTH - 48;
  const tileW = (gridW - gap * (cols - 1)) / cols;
  const tileH = (gridH - gap * (rows - 1)) / rows;
  const extra = state.sources.length - shown.length;

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: "#09090b",
        color: "#f4f4f5",
        fontFamily: "NotoSansKR",
        padding: "24px 24px 0",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", height: 64 }}>
        <div
          style={{
            display: "flex",
            background: "#e11d48",
            color: "white",
            fontSize: 22,
            padding: "6px 14px",
            borderRadius: 8,
            marginRight: 18,
          }}
        >
          {SITE_NAME}
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", fontSize: 34, lineHeight: 1.1 }}>
            {shareTitle(state)}
          </div>
          <div style={{ display: "flex", fontSize: 20, color: "#a1a1aa", marginTop: 4 }}>
            {shareDescription(state)}
          </div>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap,
          marginTop: gridTop - 24 - 64,
          width: gridW,
        }}
      >
        {shown.map((source, index) => {
          const thumb = thumbs[index];
          const isLastWithExtra = extra > 0 && index === shown.length - 1;
          return (
            <div
              key={`${source.mediaId}-${index}`}
              style={{
                display: "flex",
                position: "relative",
                width: tileW,
                height: tileH,
                borderRadius: 12,
                overflow: "hidden",
                background: source.provider === "twitch" ? "#3b1d6e" : "#18181b",
              }}
            >
              {thumb ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={thumb}
                  alt=""
                  width={tileW}
                  height={tileH}
                  style={{ objectFit: "cover", width: tileW, height: tileH }}
                />
              ) : (
                <div
                  style={{
                    display: "flex",
                    width: "100%",
                    height: "100%",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 40,
                    color: "#c4b5fd",
                  }}
                >
                  {source.provider === "twitch"
                    ? source.kind === "live"
                      ? "Twitch LIVE"
                      : "Twitch VOD"
                    : "YouTube"}
                </div>
              )}
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  bottom: 0,
                  display: "flex",
                  padding: "28px 14px 10px",
                  fontSize: 26,
                  backgroundImage:
                    "linear-gradient(to top, rgba(0,0,0,0.85), rgba(0,0,0,0))",
                }}
              >
                {sourceName(state, index)}
              </div>
              {isLastWithExtra ? (
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "rgba(0,0,0,0.6)",
                    fontSize: 64,
                  }}
                >
                  +{extra}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export async function GET(request: Request) {
  const state = decodeShareParams(new URL(request.url).searchParams);
  if (!state) {
    return new Response("Invalid share parameters", { status: 400 });
  }

  const shown = state.sources.slice(0, MAX_TILES);
  const extra = state.sources.length - shown.length;
  const text = [
    SITE_NAME,
    shareTitle(state),
    shareDescription(state),
    ...shown.map((_, i) => sourceName(state, i)),
    "YouTube Twitch LIVE VOD",
    `+${extra}`,
  ].join("");

  const [thumbs, font] = await Promise.all([
    Promise.all(
      shown.map((source) => {
        if (source.provider === "youtube") {
          return fetchThumb(`https://i.ytimg.com/vi/${source.mediaId}/hqdefault.jpg`);
        }
        if (source.kind === "live") {
          // Public live preview; Twitch serves a placeholder when offline.
          return fetchThumb(
            `https://static-cdn.jtvnw.net/previews-ttv/live_user_${source.mediaId}-640x360.jpg`,
          );
        }
        return Promise.resolve(null);
      }),
    ),
    loadKoreanFont(text),
  ]);

  return new ImageResponse(<Card state={state} thumbs={thumbs} />, {
    width: WIDTH,
    height: HEIGHT,
    fonts: font
      ? [{ name: "NotoSansKR", data: font, weight: 700, style: "normal" }]
      : undefined,
    headers: {
      // The image is fully determined by the URL.
      "Cache-Control": "public, max-age=86400, s-maxage=604800, immutable",
    },
  });
}
