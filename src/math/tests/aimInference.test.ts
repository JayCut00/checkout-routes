import { describe, expect, it } from 'vitest'
import { makeSegment } from '../board'
import { classifyContext, fitCombinedModel, inferAim, learningStats, samplesFromDartLog, sampleWeight } from '../aimInference'
import { createMatch, applyHumanDart, submitHumanTurn } from '../../501/game501'

const model = { sigmaMm: 18, biasMm: { x: 0, y: 0 } }

describe('aim inference', () => {
  it('classifies situations', () => {
    expect(classifyContext(501, 3)).toBe('scoring')
    expect(classifyContext(169, 3)).toBe('scoring') // no checkout
    expect(classifyContext(32, 1)).toBe('finish')
    expect(classifyContext(100, 2)).toBe('finish')
    expect(classifyContext(100, 1)).toBe('setup')
  })

  it('guesses T20 when scoring and T20 area is hit', () => {
    const g = inferAim(501, 3, makeSegment(20, 'single-outer'), model)
    expect(g.aimId).toBe('T20')
    expect(g.context).toBe('scoring')
  })

  it('switches to T19 when the dart clearly landed in 19', () => {
    const g = inferAim(501, 3, makeSegment(19, 'triple'), model)
    expect(g.aimId).toBe('T19')
  })

  it('guesses the pro-route double on a finish', () => {
    const g = inferAim(32, 3, makeSegment(16, 'single-outer'), model)
    expect(g.aimId).toBe('D16')
    expect(g.context).toBe('finish')
  })

  it('skips unthrown (auto-miss) darts when building samples', () => {
    let m = createMatch('pub')
    m = applyHumanDart(m, makeSegment(20, 'triple'))
    m = submitHumanTurn(m)
    const samples = samplesFromDartLog(m.humanDartLog, model)
    expect(samples).toHaveLength(1)
    expect(samples[0].inferredAimId).toBe('T20')
    expect(samples[0].hitIntended).toBe(true)
  })

  it('weights finishes above scoring darts and refits the model', () => {
    let m = createMatch('pub')
    m = { ...m, leg: { ...m.leg, humanScore: 32, currentTurn: { ...m.leg.currentTurn, scoreBefore: 32 } } }
    m = applyHumanDart(m, makeSegment(16, 'double'))
    const [finish] = samplesFromDartLog(m.humanDartLog, model)
    expect(finish.context).toBe('finish')
    expect(sampleWeight(finish)).toBeGreaterThan(0.4)
    const fit = fitCombinedModel([], [finish])
    expect(fit.sigmaMm).toBeLessThan(10) // hit exactly
    const stats = learningStats([finish])
    expect(stats.doubleAttempts).toBe(1)
    expect(stats.doubleHits).toBe(1)
  })
})
