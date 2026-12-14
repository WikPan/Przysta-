/** D&D 2014 cumulative XP thresholds, levels 1–20. */
export const xpThresholds = [
  0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000, 120000, 140000, 165000,
  195000, 225000, 265000, 305000, 355000,
] as const;
export function experienceProgress(level: number, experience: number) {
  const base = xpThresholds[Math.max(0, Math.min(19, level - 1))];
  const next = level >= 20 ? null : xpThresholds[level];
  return {
    base,
    next,
    ready: next !== null && experience >= next,
    remaining: next === null ? 0 : Math.max(0, next - experience),
    progress: next === null ? 1 : Math.max(0, Math.min(1, (experience - base) / (next - base))),
  };
}
