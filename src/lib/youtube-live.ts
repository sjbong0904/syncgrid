const REQUIRED_DURATION_SAMPLES = 3;
const MIN_DURATION_GROWTH = 0.5;

export function isYouTubeLive(
  isLive: boolean | undefined,
  durations: readonly number[] = [],
): boolean {
  if (isLive === true) return true;

  // The IFrame API reports elapsed stream time for live broadcasts. Require
  // repeated growth after metadata loads so 0 or a one-off correction won't count.
  const samples = durations.slice(-REQUIRED_DURATION_SAMPLES);
  return samples.length === REQUIRED_DURATION_SAMPLES && samples.every(
    (duration, index) =>
      Number.isFinite(duration) && duration > 0 &&
      (index === 0 || duration - samples[index - 1] >= MIN_DURATION_GROWTH),
  );
}
