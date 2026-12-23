// Counts how often something happens, to stop too many requests. Returns a
// function that says whether one more is allowed for this key (an email or a
// visitor's address). The counts are kept in memory, so a restart clears them.
export function createLimiter(max: number, periodMs: number) {
  const timesByKey = new Map<string, number[]>();

  return function isAllowed(key: string, now = Date.now()): boolean {
    // Forget everything older than the period, so the memory used stays small.
    for (const [oldKey, times] of timesByKey) {
      const recent = times.filter((time) => now - time < periodMs);
      if (recent.length > 0) timesByKey.set(oldKey, recent);
      else timesByKey.delete(oldKey);
    }

    const times = timesByKey.get(key) ?? [];
    if (times.length >= max) return false;
    timesByKey.set(key, [...times, now]);
    return true;
  };
}
