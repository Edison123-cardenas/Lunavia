const DAY_MS = 86_400_000;

/** Use the analysed sample interval, so unsubmitted date edits do not change the player. */
export function periodProgress(start?: string, end?: string, current?: string): { day: number; totalDays: number } | undefined {
  if (!start || !end || !current) return undefined;
  const first = Date.parse(start);
  const last = Date.parse(end);
  const instant = Date.parse(current);
  if (![first, last, instant].every(Number.isFinite) || last <= first) return undefined;
  const totalDays = Math.max(1, Math.ceil((last - first) / DAY_MS));
  // The final sample is the endpoint, not the beginning of an extra day.
  const day = Math.min(totalDays, Math.max(1, Math.floor((instant - first) / DAY_MS) + 1));
  return { day, totalDays };
}
