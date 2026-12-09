import { describe, expect, it } from 'vitest'
import { homeStats } from './homeStats'
import type { MatchHistoryEntry } from '../shared/types/game'

function entry(avg: number, winner: 'human' | 'cpu', darts: number): MatchHistoryEntry {
  return {
    version: 1,
    matchId: `m${avg}${darts}`,
    cpuLevel: 'pub',
    winner,
    humanDartsThrown: darts,
    cpuDartsThrown: 20,
    humanThreeDartAvg: avg,
    completedAt: '2026-01-01T00:00:00.000Z',
    humanDartLog: [],
  }
}

describe('homeStats', () => {
  it('returns empty values with no history', () => {
    const s = homeStats([])
    expect(s).toMatchObject({ matches: 0, wins: 0, avg: null, bestAvg: null, bestLeg: null, recentAvgs: [] })
  })

  it('computes average, best average, wins and best leg', () => {
    const s = homeStats([entry(40, 'cpu', 30), entry(60, 'human', 27), entry(50, 'human', 21)])
    expect(s.matches).toBe(3)
    expect(s.wins).toBe(2)
    expect(s.avg).toBe(50)
    expect(s.bestAvg).toBe(60)
    expect(s.bestLeg).toBe(21)
    expect(s.recentAvgs).toEqual([40, 60, 50])
  })
})
