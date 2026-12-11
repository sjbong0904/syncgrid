import type { MediaPlayer } from "@/lib/media";

const players = new Map<string, MediaPlayer>();

export function registerPlayer(slotId: string, player: MediaPlayer): void {
  players.set(slotId, player);
}

export function unregisterPlayer(slotId: string): void {
  players.delete(slotId);
}

export function getPlayer(slotId: string): MediaPlayer | undefined {
  return players.get(slotId);
}

export function getRegisteredPlayers(): ReadonlyMap<string, MediaPlayer> {
  return players;
}

export function hasPlayingPlayer(): boolean {
  return Array.from(players.values()).some((player) => !player.isPaused());
}
