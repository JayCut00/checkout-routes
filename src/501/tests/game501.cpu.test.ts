import { describe, expect, it } from 'vitest'
import {
  CPU_LEVELS,
  applyCpuDart,
  applyCpuTurn,
  applyHumanDart,
  confirmTurnWithAutoMisses,
  createMatch,
  createTurn,
  finalizeCpuTurn,
  getCpuLevel,
  humanThreeDartAvg,
  isMatchComplete,
  submitHumanTurn,
  turnPointsScored,
  undoHumanDart,
} from '../game501'
import { makeSegment } from '../../math/board'
import type { MatchState } from '../../shared/types/game'

const T20 = makeSegment(20, 'triple')
const S20 = makeSegment(20, 'single-outer')
const D20 = makeSegment(20, 'double')

/** A match where the human has submitted an empty visit, so it's the CPU's turn. */
function cpuToThrow(): MatchState {
  return submitHumanTurn(createMatch('pub'))
}

function withCpuScore(m: MatchState, score: number): MatchState {
  return { ...m, leg: { ...m.leg, cpuScore: score, currentTurn: { ...m.leg.currentTurn, scoreBefore: score } } }
}

describe('game501 empty submit', () => {
  it('submitting with no darts records three auto-misses and passes to the CPU', () => {
    const m = cpuToThrow()
    expect(m.humanDartLog).toHaveLength(3)
    expect(m.humanDartLog.every((d) => d.isAutoMiss)).toBe(true)
    expect(m.leg.humanScore).toBe(501)
    expect(m.leg.humanDartsThrown).toBe(3)
    expect(m.leg.currentPlayer).toBe('cpu')
  })
})

describe('game501 CPU visits', () => {
  it('auto-confirms after the third dart and hands back to the human', () => {
    let m = cpuToThrow()
    m = applyCpuDart(m, T20)
    m = applyCpuDart(m, T20)
    expect(m.leg.currentPlayer).toBe('cpu')
    m = applyCpuDart(m, T20)
    expect(m.leg.cpuScore).toBe(321)
    expect(m.leg.cpuDartsThrown).toBe(3)
    expect(m.leg.currentPlayer).toBe('human')
  })

  it('leaves the visit open without autoConfirm until finalizeCpuTurn', () => {
    let m = cpuToThrow()
    for (let i = 0; i < 3; i++) m = applyCpuDart(m, S20, new Date(), false)
    expect(m.leg.currentPlayer).toBe('cpu')
    expect(m.leg.currentTurn.darts).toHaveLength(3)
    // A fourth dart is ignored.
    expect(applyCpuDart(m, S20, new Date(), false)).toBe(m)
    m = finalizeCpuTurn(m)
    expect(m.leg.cpuScore).toBe(441)
    expect(m.leg.currentPlayer).toBe('human')
  })

  it('CPU checkout ends the match', () => {
    const m = applyCpuDart(withCpuScore(cpuToThrow(), 40), D20)
    expect(m.leg.winner).toBe('cpu')
    expect(m.status).toBe('complete')
    expect(isMatchComplete(m)).toBe(true)
  })

  it('CPU checkout via finalizeCpuTurn also ends the match', () => {
    let m = applyCpuDart(withCpuScore(cpuToThrow(), 40), D20, new Date(), false)
    expect(m.leg.winner).toBeNull()
    m = finalizeCpuTurn(m)
    expect(m.leg.winner).toBe('cpu')
    expect(m.status).toBe('complete')
  })

  it('CPU bust keeps the visit-start score', () => {
    const m = applyCpuDart(withCpuScore(cpuToThrow(), 20), T20)
    expect(m.leg.cpuScore).toBe(20)
    expect(m.leg.currentPlayer).toBe('human')
  })

  it('applyCpuTurn plays a short visit and finalizes it', () => {
    const m = applyCpuTurn(cpuToThrow(), [T20])
    expect(m.leg.cpuScore).toBe(441)
    expect(m.leg.currentPlayer).toBe('human')
  })

  it('applyCpuTurn stops at a checkout', () => {
    const m = applyCpuTurn(withCpuScore(cpuToThrow(), 40), [D20, T20, T20])
    expect(m.leg.winner).toBe('cpu')
    expect(m.leg.cpuDartsThrown).toBe(1)
  })

  it('ignores CPU darts on the human turn and human actions on the CPU turn', () => {
    const human = createMatch('pub')
    expect(applyCpuDart(human, T20)).toBe(human)
    expect(finalizeCpuTurn(human)).toBe(human)
    const cpu = cpuToThrow()
    expect(applyHumanDart(cpu, T20)).toBe(cpu)
    expect(undoHumanDart(cpu)).toBe(cpu)
    expect(submitHumanTurn(cpu)).toBe(cpu)
  })

  it('ignores all moves once the match is complete', () => {
    const done = applyCpuDart(withCpuScore(cpuToThrow(), 40), D20)
    expect(applyCpuDart(done, T20)).toBe(done)
    expect(finalizeCpuTurn(done)).toBe(done)
    expect(applyHumanDart(done, T20)).toBe(done)
    expect(undoHumanDart(done)).toBe(done)
    expect(submitHumanTurn(done)).toBe(done)
  })
})

describe('game501 helpers', () => {
  it('looks up CPU levels', () => {
    for (const level of CPU_LEVELS) expect(getCpuLevel(level.id)).toBe(level)
  })

  it('computes the human 3-dart average', () => {
    expect(humanThreeDartAvg(createMatch('pub'))).toBe(0)
    let m = createMatch('pub')
    m = applyHumanDart(m, T20)
    m = applyHumanDart(m, T20)
    m = applyHumanDart(m, T20)
    m = submitHumanTurn(m)
    expect(humanThreeDartAvg(m)).toBe(180)
  })

  it('counts turn points, zero for a bust', () => {
    const turn = createTurn('human', 0, 100)
    expect(turnPointsScored(turn)).toBe(0)
    let m = createMatch('pub')
    m = applyHumanDart(m, T20)
    expect(turnPointsScored(m.leg.currentTurn)).toBe(60)
    expect(turnPointsScored({ ...m.leg.currentTurn, busted: true })).toBe(0)
  })

  it('confirmTurnWithAutoMisses fills to three darts and confirms', () => {
    const t = confirmTurnWithAutoMisses(createTurn('human', 0, 100))
    expect(t.darts).toHaveLength(3)
    expect(t.confirmed).toBe(true)
    expect(confirmTurnWithAutoMisses(t)).toBe(t)
  })
})
