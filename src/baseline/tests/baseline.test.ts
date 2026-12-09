import { describe, expect, it } from 'vitest'
import { BASELINE_TARGET_COUNT, createBaselineSample, suggestNextBaselineTarget } from '../baseline'
import { getAimTarget } from '../../math/targets'
import { makeSegment } from '../../math/board'

describe('suggestNextBaselineTarget', () => {
  it('returns a target and avoids immediate repeat when possible', () => {
    const t20 = getAimTarget('T20')!
    const first = suggestNextBaselineTarget([])
    expect(first.id).toBeTruthy()
    const samples = [createBaselineSample(t20, makeSegment(20, 'triple'))]
    const second = suggestNextBaselineTarget(samples)
    expect(second.id).not.toBe(samples[0].suggestedTargetId)
  })

  it('never suggests the same target twice in a row over a full baseline', () => {
    const samples = []
    for (let i = 0; i < BASELINE_TARGET_COUNT; i++) {
      const t = suggestNextBaselineTarget(samples)
      if (i > 0) expect(t.id).not.toBe(samples[i - 1].suggestedTargetId)
      samples.push(createBaselineSample(t, makeSegment(20, 'triple')))
    }
  })
})

describe('createBaselineSample', () => {
  it('records the suggested target and an estimated landing point', () => {
    const t20 = getAimTarget('T20')!
    const s = createBaselineSample(t20, makeSegment(20, 'triple'))
    expect(s.suggestedTargetId).toBe('T20')
    expect(s.actualSegment.label).toBe('T20')
    expect(s.actualPointMm.y).toBeCloseTo(103, 0)
  })
})
