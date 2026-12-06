import { describe, expect, it } from 'vitest'
import {
  STALE_AFTER_MS,
  formatAge,
  isSnapshotStale,
  staleDataMessage,
  staleRefreshMessage,
} from './freshness.ts'

const NOW = Date.parse('2026-12-06T12:00:00Z')

describe('snapshot freshness', () => {
  it('treats a snapshot inside 90 minutes as fresh', () => {
    const asOf = NOW - STALE_AFTER_MS
    expect(isSnapshotStale(asOf, NOW)).toBe(false)
    expect(staleDataMessage(asOf, NOW)).toBeNull()
  })

  it('flags a snapshot older than 90 minutes', () => {
    const asOf = NOW - (2 * 60 + 1) * 60 * 1000
    expect(isSnapshotStale(asOf, NOW)).toBe(true)
    expect(staleDataMessage(asOf, NOW)).toBe('Stale data · snapshot is 2 h 1 min old')
  })

  it('flags a missing timestamp', () => {
    expect(isSnapshotStale(null, NOW)).toBe(true)
    expect(staleDataMessage(null, NOW)).toBe('Stale data · snapshot has no timestamp')
  })

  it('does not flag a clock that is slightly ahead', () => {
    expect(isSnapshotStale(NOW + 60_000, NOW)).toBe(false)
  })

  it('formats longer ages in hours and days', () => {
    expect(formatAge(0)).toBe('0 min')
    expect(formatAge(2 * 60 * 60 * 1000)).toBe('2 h')
    expect(formatAge((3 * 60 + 5) * 60 * 1000)).toBe('3 h 5 min')
    expect(formatAge(3 * 24 * 60 * 60 * 1000)).toBe('3 d')
  })

  it('names a failed refresh as stale data', () => {
    expect(staleRefreshMessage('Snapshot returned 404')).toBe(
      'Stale data · refresh failed (Snapshot returned 404). Showing the last good snapshot.',
    )
  })
})
