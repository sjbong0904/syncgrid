/**
 * Flat scenes that stand in for video frames in the landing preview. All four
 * show the same match (red 2-1 white, 72nd minute) the way people watch one
 * event from several feeds: the broadcast, a watch-along stream, another
 * camera angle and a stats feed. Decorative only.
 */

import type { ReactNode } from "react";

const SCENE_CLASS = "absolute inset-0 h-full w-full";
const RED = "#f43f5e";
const WHITE = "#e4e4e7";
const LINE = "rgb(255 255 255 / 0.55)";
const MONO = "ui-monospace, monospace";

function Scene({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" className={SCENE_CLASS}>
      {children}
    </svg>
  );
}

/** Top-down pitch drawn in a 100×60 box, placed at x/y with the given size. */
function Pitch({ x, y, width, height, children }: {
  x: number;
  y: number;
  width: number;
  height: number;
  children?: ReactNode;
}) {
  return (
    <svg x={x} y={y} width={width} height={height} viewBox="0 0 100 60" preserveAspectRatio="none">
      <rect width="100" height="60" fill="#166534" />
      {[0, 20, 40, 60, 80].map((stripe) => (
        <rect key={stripe} x={stripe} width="10" height="60" fill="#15803d" />
      ))}
      <g fill="none" stroke={LINE} strokeWidth="0.8">
        <rect x="3" y="3" width="94" height="54" />
        <path d="M50 3 V57" />
        <circle cx="50" cy="30" r="8" />
        <rect x="3" y="17" width="12" height="26" />
        <rect x="85" y="17" width="12" height="26" />
      </g>
      {children}
    </svg>
  );
}

function Player({ cx, cy, color }: { cx: number; cy: number; color: string }) {
  return <circle cx={cx} cy={cy} r="2" fill={color} stroke="#0a0a0a" strokeWidth="0.5" />;
}

function ScoreBug() {
  return (
    <g fontFamily={MONO} fontSize="5.5">
      <rect x="112" y="5" width="42" height="9" rx="1.5" fill="#09090b" opacity="0.85" />
      <rect x="114" y="7.5" width="3" height="4" fill={RED} />
      <text x="119" y="11.6" fill="#fafafa">2-1</text>
      <rect x="131" y="7.5" width="3" height="4" fill={WHITE} />
      <text x="137" y="11.6" fill="#a1a1aa">72&apos;</text>
    </g>
  );
}

function MatchScene() {
  return (
    <Scene>
      <rect width="160" height="90" fill="#0c0f14" />
      <g fill="#27272a">
        {Array.from({ length: 20 }, (_, index) => (
          <circle key={index} cx={4 + index * 8} cy={index % 2 ? 9 : 12} r="3" />
        ))}
      </g>
      <Pitch x={0} y={18} width={160} height={72}>
        <Player cx={30} cy={22} color={RED} />
        <Player cx={44} cy={38} color={RED} />
        <Player cx={58} cy={28} color={RED} />
        <Player cx={66} cy={44} color={RED} />
        <Player cx={52} cy={18} color={WHITE} />
        <Player cx={70} cy={32} color={WHITE} />
        <Player cx={78} cy={20} color={WHITE} />
        <Player cx={90} cy={30} color={WHITE} />
        <circle cx="62" cy="30" r="1.2" fill="#fafafa" />
      </Pitch>
      <ScoreBug />
    </Scene>
  );
}

function WatchAlongScene() {
  return (
    <Scene>
      <rect width="160" height="90" fill="#17141f" />
      <rect x="66" y="10" width="86" height="50" rx="2" fill="#09090b" />
      <Pitch x={69} y={13} width={80} height={44}>
        <Player cx={44} cy={38} color={RED} />
        <Player cx={58} cy={28} color={RED} />
        <Player cx={70} cy={32} color={WHITE} />
        <Player cx={78} cy={20} color={WHITE} />
        <circle cx="62" cy="30" r="1.4" fill="#fafafa" />
      </Pitch>
      <rect x="104" y="60" width="10" height="6" fill="#27272a" />
      <circle cx="40" cy="44" r="12" fill="#c9a58c" />
      <path d="M29 42 Q29 28 40 28 Q51 28 51 42" fill="none" stroke="#0a0a0a" strokeWidth="3" />
      <rect x="25.5" y="40" width="6" height="9" rx="2" fill="#0a0a0a" />
      <rect x="48.5" y="40" width="6" height="9" rx="2" fill="#0a0a0a" />
      <path d="M36 50 Q40 54 44 50" fill="none" stroke="#0a0a0a" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M14 90 Q40 58 66 90Z" fill="#334155" />
      <path d="M28 66 L52 66 L46 76 L34 76Z" fill={RED} />
    </Scene>
  );
}

function OtherAngleScene() {
  return (
    <Scene>
      <rect width="160" height="90" fill="#0c0f14" />
      <g fill="#27272a">
        {Array.from({ length: 14 }, (_, index) => (
          <circle key={index} cx={6 + index * 11.5} cy={index % 2 ? 8 : 11} r="4" />
        ))}
      </g>
      <rect y="40" width="160" height="50" fill="#166534" />
      <rect x="40" y="40" width="40" height="50" fill="#15803d" />
      <rect x="120" y="40" width="40" height="50" fill="#15803d" />
      <g fill="none" stroke={LINE} strokeWidth="0.6">
        {[30, 38, 46, 54, 62, 70, 78, 86, 94, 102, 110, 118, 126].map((netX) => (
          <path key={netX} d={`M${netX} 20 V54`} />
        ))}
        {[26, 32, 38, 44, 50].map((netY) => (
          <path key={netY} d={`M30 ${netY} H130`} />
        ))}
      </g>
      <path d="M28 54 V18 H132 V54" fill="none" stroke="#fafafa" strokeWidth="2.4" />
      <path d="M8 74 H152" stroke={LINE} strokeWidth="0.8" />
      <circle cx="96" cy="31" r="4" fill={WHITE} />
      <path d="M90 34 L102 34 L108 46 L86 48Z" fill={WHITE} />
      <path d="M86 40 L74 30" stroke={WHITE} strokeWidth="3" strokeLinecap="round" />
      <circle cx="68" cy="27" r="2.6" fill="#fafafa" stroke="#0a0a0a" strokeWidth="0.5" />
      <circle cx="58" cy="62" r="4.5" fill="#c9a58c" />
      <path d="M50 88 L52 68 Q58 64 64 68 L66 88Z" fill={RED} />
    </Scene>
  );
}

function StatsScene() {
  const bars = [
    { red: 58, white: 42 },
    { red: 12, white: 7 },
    { red: 5, white: 3 },
  ];
  return (
    <Scene>
      <rect width="160" height="90" fill="#0b0f17" />
      <Pitch x={8} y={18} width={70} height={42}>
        <g fill={RED}>
          <circle cx="62" cy="24" r="9" opacity="0.5" />
          <circle cx="72" cy="34" r="7" opacity="0.6" />
          <circle cx="80" cy="28" r="5" opacity="0.75" />
        </g>
      </Pitch>
      <ScoreBug />
      {bars.map((bar, index) => {
        const total = bar.red + bar.white;
        const redWidth = (bar.red / total) * 64;
        const barY = 24 + index * 14;
        return (
          <g key={barY}>
            <rect x="88" y={barY} width={redWidth} height="5" fill={RED} />
            <rect x={88 + redWidth} y={barY} width={64 - redWidth} height="5" fill={WHITE} />
          </g>
        );
      })}
      <g fill="#3f3f46">
        {[10, 18, 26, 34, 42, 50, 58, 66].map((barX, index) => (
          <rect key={barX} x={barX} y={84 - (index % 4) * 3 - 6} width="5" height={(index % 4) * 3 + 6} />
        ))}
      </g>
      <path d="M88 80 L100 74 L112 77 L124 68 L136 71 L152 62" fill="none" stroke={RED} strokeWidth="1.4" />
    </Scene>
  );
}

export const HERO_SCENES = [MatchScene, WatchAlongScene, OtherAngleScene, StatsScene] as const;
