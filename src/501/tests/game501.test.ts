import { describe, expect, it } from 'vitest'
import { createMatch, applyHumanDart, submitHumanTurn, undoHumanDart, isBustDart, isLegalCheckoutDart, missSegment } from '../game501'
import { makeSegment } from '../../math/board'

describe('game501 engine', () => {
  it('starts a 501 leg for human', () => {
    const m = createMatch('pub')
    expect(m.leg.humanScore).toBe(501)
    expect(m.leg.cpuScore).toBe(501)
    expect(m.leg.currentPlayer).toBe('human')
  })

  it('scores a normal dart', () => {
    const m = createMatch('pub')
    const m2 = applyHumanDart(m, makeSegment(20, 'triple'))
    expect(m2.leg.currentTurn.darts).toHaveLength(1)
    expect(m2.leg.currentTurn.darts[0].scoreAfter).toBe(441)
    expect(m2.leg.humanScore).toBe(501) // not confirmed yet
  })

  it('busts on score of 1 and reverts to visit start', () => {
    let m = createMatch('pub')
    // force a score by applying darts manually through state manipulation via turns
    m = { ...m, leg: { ...m.leg, humanScore: 17, currentTurn: { ...m.leg.currentTurn, scoreBefore: 17 } } }
    const m2 = submitHumanTurn(applyHumanDart(m, makeSegment(16, 'single-outer')))
    expect(m2.leg.humanScore).toBe(17)
    expect(m2.leg.currentPlayer).toBe('cpu')
    const lastHuman = m2.humanDartLog[m2.humanDartLog.length - 1]
    expect(lastHuman.isBust).toBe(true)
  })

  it('scores normally when remaining is not a bust/checkout', () => {
    let m = createMatch('pub')
    m = { ...m, leg: { ...m.leg, humanScore: 40, currentTurn: { ...m.leg.currentTurn, scoreBefore: 40 } } }
    const m2 = applyHumanDart(m, makeSegment(20, 'single-outer'))
    // 20 remaining but not bust by 1/negative; it's a normal score
    expect(m2.leg.currentTurn.busted).toBe(false)
    expect(m2.leg.currentTurn.darts[0].scoreAfter).toBe(20)
    expect(m2.leg.currentPlayer).toBe('human')
  })

  it('busts when reaching 0 without double', () => {
    let m = createMatch('pub')
    m = { ...m, leg: { ...m.leg, humanScore: 20, currentTurn: { ...m.leg.currentTurn, scoreBefore: 20 } } }
    const m2 = submitHumanTurn(applyHumanDart(m, makeSegment(20, 'single-outer')))
    expect(m2.leg.humanScore).toBe(20)
    expect(m2.leg.currentPlayer).toBe('cpu')
    const lastHuman = m2.humanDartLog[m2.humanDartLog.length - 1]
    expect(lastHuman.isBust).toBe(true)
  })

  it('checks out on double', () => {
    let m = createMatch('pub')
    m = { ...m, leg: { ...m.leg, humanScore: 40, currentTurn: { ...m.leg.currentTurn, scoreBefore: 40 } } }
    const m2 = submitHumanTurn(applyHumanDart(m, makeSegment(20, 'double')))
    expect(m2.leg.currentTurn.checkout).toBe(true)
    expect(m2.leg.winner).toBe('human')
    expect(m2.status).toBe('complete')
  })

  it('checks out on inner bull (50) as double', () => {
    let m = createMatch('pub')
    m = { ...m, leg: { ...m.leg, humanScore: 50, currentTurn: { ...m.leg.currentTurn, scoreBefore: 50 } } }
    const m2 = submitHumanTurn(applyHumanDart(m, makeSegment(50, 'inner-bull')))
    expect(m2.leg.currentTurn.checkout).toBe(true)
    expect(m2.leg.winner).toBe('human')
  })

  it('undo removes last unconfirmed dart', () => {
    let m = createMatch('pub')
    m = applyHumanDart(m, makeSegment(20, 'single-outer'))
    m = applyHumanDart(m, makeSegment(5, 'single-outer'))
    expect(m.leg.currentTurn.darts).toHaveLength(2)
    const undone = undoHumanDart(m)
    expect(undone.leg.currentTurn.darts).toHaveLength(1)
    expect(undone.leg.currentTurn.confirmed).toBe(false)
  })

  it('submit fills remaining darts with auto-misses', () => {
    let m = createMatch('pub')
    m = applyHumanDart(m, makeSegment(20, 'single-outer'))
    const submitted = submitHumanTurn(m)
    expect(submitted.humanDartLog.filter(d => d.turnIndex === 0)).toHaveLength(3)
    const lastTwo = submitted.humanDartLog.slice(-2)
    expect(lastTwo.every(d => d.isAutoMiss)).toBe(true)
    expect(lastTwo.every(d => d.segment.label === 'Miss')).toBe(true)
    expect(submitted.leg.currentPlayer).toBe('cpu')
    expect(submitted.leg.humanScore).toBe(481)
  })

  it('bust waits for submit and can be undone', () => {
    let m = createMatch('pub')
    m = { ...m, leg: { ...m.leg, humanScore: 20, currentTurn: { ...m.leg.currentTurn, scoreBefore: 20 } } }
    const busted = applyHumanDart(m, makeSegment(20, 'triple'))
    expect(busted.leg.currentTurn.busted).toBe(true)
    expect(busted.leg.currentPlayer).toBe('human')
    const undone = undoHumanDart(busted)
    expect(undone.leg.currentTurn.darts).toHaveLength(0)
    expect(undone.leg.currentTurn.busted).toBe(false)
    expect(undone.humanDartLog).toHaveLength(0)
  })
})

describe('game501 helpers', () => {
  it('detects bust and legal checkout', () => {
    expect(isBustDart(2, makeSegment(1, 'single-outer'))).toBe(true)
    expect(isLegalCheckoutDart(32, makeSegment(16, 'double'))).toBe(true)
    expect(isLegalCheckoutDart(50, makeSegment(50, 'inner-bull'))).toBe(true)
    expect(isLegalCheckoutDart(25, makeSegment(25, 'outer-bull'))).toBe(false)
  })

  it('miss segment is zero', () => {
    expect(missSegment().score).toBe(0)
  })
})


