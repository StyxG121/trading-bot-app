import { describe, expect, it } from 'vitest'
import { PAGES_SNAPSHOT_URL, defaultDataUrl, desktopApp } from './storage.ts'

describe('snapshot source', () => {
  it('keeps the phone app on the bundled snapshot path', () => {
    expect(desktopApp).toBe(false)
    expect(defaultDataUrl()).toBe('/data/snapshot.json')
  })

  it('points the desktop shell at the GitHub Pages snapshot', () => {
    expect(PAGES_SNAPSHOT_URL).toBe('https://styxg121.github.io/trading-bot-app/data/snapshot.json')
  })
})
