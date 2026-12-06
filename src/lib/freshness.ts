/** The book is pushed about every 30 minutes. Past 90 minutes, an update was missed. */
export const STALE_AFTER_MS = 90 * 60 * 1000

export function snapshotAgeMs(asOfMs: number | null, now: number): number | null {
  if (asOfMs == null || !Number.isFinite(asOfMs) || !Number.isFinite(now)) return null
  return now - asOfMs
}

export function isSnapshotStale(asOfMs: number | null, now: number): boolean {
  const age = snapshotAgeMs(asOfMs, now)
  if (age == null) return true
  return age > STALE_AFTER_MS
}

export function formatAge(ageMs: number): string {
  const minutes = Math.max(0, Math.floor(ageMs / 60_000))
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const rem = minutes % 60
  if (hours < 48) return rem === 0 ? `${hours} h` : `${hours} h ${rem} min`
  const days = Math.floor(hours / 24)
  return `${days} d`
}

export function staleDataMessage(asOfMs: number | null, now: number): string | null {
  if (!isSnapshotStale(asOfMs, now)) return null
  const age = snapshotAgeMs(asOfMs, now)
  if (age == null) return 'Stale data · snapshot has no timestamp'
  return `Stale data · snapshot is ${formatAge(age)} old`
}

export function staleRefreshMessage(error: string): string {
  return `Stale data · refresh failed (${error}). Showing the last good snapshot.`
}
