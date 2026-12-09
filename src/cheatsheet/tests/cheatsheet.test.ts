import { describe, expect, it } from 'vitest'
import { buildCheatsheet, filterEntries, finishableScores, groupEntries, sheetKeyFor } from '../cheatsheet'

const model = { sigmaMm: 20, biasMm: { x: 0, y: 0 } }

describe('cheatsheet', () => {
  it('covers every 3-dart finish except bogey numbers', () => {
    const scores = finishableScores()
    expect(scores).toContain(170)
    expect(scores).toContain(2)
    for (const bogey of [169, 168, 166, 165, 163, 162, 159]) expect(scores).not.toContain(bogey)
  })

  it('builds a full sheet fast enough for a phone', () => {
    const t0 = performance.now()
    const sheet = buildCheatsheet(model)
    const ms = performance.now() - t0
    expect(sheet.entries.length).toBe(finishableScores().length)
    expect(sheet.entries.every((e) => e.route.length > 0 && e.pro.length > 0)).toBe(true)
    expect(ms).toBeLessThan(4000)
  })

  it('filters and groups', () => {
    const sheet = buildCheatsheet(model)
    const low = filterEntries(sheet.entries, 'low')
    expect(low.every((e) => e.score <= 40)).toBe(true)
    expect(filterEntries(sheet.entries, 'differs').every((e) => !e.sameAsPro)).toBe(true)
    expect(groupEntries(sheet.entries).map((g) => g.group.id)).toEqual(['low', 'mid', 'two', 'big', 'max'])
  })

  it('model key ignores tiny refits', () => {
    expect(sheetKeyFor({ sigmaMm: 20.1, biasMm: { x: 0.2, y: 0 } })).toBe(sheetKeyFor(model))
  })
})
