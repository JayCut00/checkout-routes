import { describe, expect, it } from 'vitest'
import { compareRoutes, proRouteFinishProb, tablesForModel } from '../recommend'

const tight = { sigmaMm: 8, biasMm: { x: 0, y: 0 } }
const loose = { sigmaMm: 30, biasMm: { x: 0, y: 0 } }

describe('personalized vs pro routes', () => {
  it('builds tables quickly enough for the UI', () => {
    const t0 = performance.now()
    tablesForModel({ sigmaMm: 21, biasMm: { x: 1, y: -2 } })
    compareRoutes(121, 3, { sigmaMm: 21, biasMm: { x: 1, y: -2 } })
    expect(performance.now() - t0).toBeLessThan(3000)
  })

  it('personal route is never meaningfully worse than pro', () => {
    for (const score of [40, 81, 100, 121, 170]) {
      const c = compareRoutes(score, 3, loose)
      expect(c.finishable).toBe(true)
      expect(c.personal.finishProb).toBeGreaterThanOrEqual(c.pro!.finishProb - 0.01)
      expect(c.personal.aimIds.length).toBeGreaterThan(0)
    }
  })

  it('better players finish more often', () => {
    expect(compareRoutes(40, 3, tight).personal.finishProb).toBeGreaterThan(compareRoutes(40, 3, loose).personal.finishProb)
  })

  it('pro probability matches a simple single-dart double case', () => {
    const tables = tablesForModel(tight)
    const p = proRouteFinishProb(40, 1, tables)
    expect(p).toBeCloseTo(tables.tables.D20.byKey.D20?.prob ?? 0, 5)
  })

  it('flags unfinishable states', () => {
    const c = compareRoutes(170, 2, loose)
    expect(c.finishable).toBe(false)
    expect(c.explanation).toMatch(/can't be finished/)
  })

  it('prefers a single bed over a near-equal treble (41: aim a single, not T3)', () => {
    const c = compareRoutes(41, 3, { sigmaMm: 20, biasMm: { x: 0, y: 0 } })
    expect(c.personal.aimIds[0]).toMatch(/^S/)
  })

  it('returns a full route, not only the first dart', () => {
    const c = compareRoutes(100, 3, tight)
    expect(c.personal.aimIds.length).toBeGreaterThanOrEqual(2)
  })
})
