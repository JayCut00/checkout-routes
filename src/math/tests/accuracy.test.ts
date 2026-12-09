import { describe, expect, it } from 'vitest'
import { estimatePointForSegment, fitThrowModelFromBaseline } from '../accuracy'
import { getAimTarget } from '../targets'
import { makeSegment, segmentFromInput } from '../board'
import { createBaselineSample } from '../../baseline/baseline'

describe('segmentFromInput', () => {
  it('maps single/double/triple number inputs', () => {
    expect(segmentFromInput('single', 20).label).toBe('S20')
    expect(segmentFromInput('double', 16).label).toBe('D16')
    expect(segmentFromInput('triple', 19).label).toBe('T19')
  })

  it('maps bulls and miss', () => {
    expect(segmentFromInput('single', 25).label).toBe('OB')
    expect(segmentFromInput('double', 50).label).toBe('IB')
    expect(segmentFromInput('single', 0).label).toBe('Miss')
  })
})

describe('estimatePointForSegment', () => {
  it('uses board center for bulls', () => {
    const aim = { x: 0, y: 103 }
    expect(estimatePointForSegment(makeSegment(25, 'outer-bull'), aim)).toEqual({ x: 0, y: 0 })
    expect(estimatePointForSegment(makeSegment(50, 'inner-bull'), aim)).toEqual({ x: 0, y: 0 })
  })

  it('maps a hit to the segment center on the expected bed', () => {
    const aim = getAimTarget('T20')!
    const p = estimatePointForSegment(makeSegment(20, 'triple'), aim.point)
    expect(p.x).toBeCloseTo(0, 1)
    expect(p.y).toBeCloseTo(103, 1)
  })

  it('maps miss to a far point on the aim ray', () => {
    const aim = getAimTarget('T20')!
    const p = estimatePointForSegment(makeSegment(0, 'miss'), aim.point)
    expect(p.x).toBeCloseTo(0, 1)
    expect(p.y).toBeCloseTo(190, 1)
  })
})

describe('fitThrowModelFromBaseline', () => {
  it('returns default-like confidence for empty samples', () => {
    const fit = fitThrowModelFromBaseline([])
    expect(fit.sampleCount).toBe(0)
    expect(fit.confidence).toBe('low')
  })

  it('computes a tight sigma for perfect hits (clamped minimum)', () => {
    const t20 = getAimTarget('T20')!
    const samples = Array.from({ length: 6 }, () => createBaselineSample(t20, makeSegment(20, 'triple')))
    const fit = fitThrowModelFromBaseline(samples)
    expect(fit.sampleCount).toBe(6)
    expect(fit.sigmaMm).toBe(5)
    expect(Math.abs(fit.biasMm.x)).toBeLessThan(0.01)
    expect(Math.abs(fit.biasMm.y)).toBeLessThan(0.01)
  })

  it('computes larger sigma and bias for consistent misses', () => {
    const t20 = getAimTarget('T20')! // aim at (0,103)
    // Actual always lands at S1 center (around 58.8, 18.1mm) -> clear bias/sigma
    const s1 = makeSegment(1, 'single-outer')
    const samples = Array.from({ length: 6 }, () => createBaselineSample(t20, s1))
    const fit = fitThrowModelFromBaseline(samples)
    expect(fit.sigmaMm).toBeGreaterThan(20)
    expect(Math.abs(fit.biasMm.x)).toBeGreaterThan(10)
  })
})
