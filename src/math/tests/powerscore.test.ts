import { describe, expect, it } from 'vitest'
import { opponentThreat, powerAdvice } from '../powerscore'

const pub = { sigmaMm: 20, biasMm: { x: 0, y: 0 } }
const good = { sigmaMm: 12, biasMm: { x: 0, y: 0 } }

describe('powerscoring', () => {
  it('opponent on a bogey number or above 170 is no threat', () => {
    expect(opponentThreat(169, pub)).toBe(0)
    expect(opponentThreat(250, pub)).toBe(0)
    expect(opponentThreat(40, pub)).toBeGreaterThan(0.1)
  })

  it('far from home: score mode', () => {
    expect(powerAdvice(501, 3, pub, 0).mode).toBe('score')
  })

  it('in powerscoring range: set up to leave a finish', () => {
    const a = powerAdvice(230, 3, good, 0)
    expect(a.mode).toBe('setup')
    expect(a.intendedLeave).not.toBeNull()
    expect(a.intendedLeave!).toBeLessThanOrEqual(170)
  })

  it('easy finishes stay finishes', () => {
    expect(powerAdvice(40, 3, pub, 0).mode).toBe('finish')
    expect(powerAdvice(41, 3, pub, 0.35).mode).toBe('finish')
  })

  it('threat lowers the two-visit value', () => {
    expect(powerAdvice(121, 3, pub, 0.5).twoVisitProb).toBeLessThan(powerAdvice(121, 3, pub, 0).twoVisitProb)
  })

  it('the advised aim is at least as good as going for it (two-visit value)', () => {
    for (const s of [81, 121, 141, 170]) {
      const a = powerAdvice(s, 3, pub, 0)
      if (a.goForItProb !== null) expect(a.twoVisitProb).toBeGreaterThanOrEqual(a.goForItProb - 0.011)
    }
  })
})
