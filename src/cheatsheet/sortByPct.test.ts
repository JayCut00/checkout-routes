import { describe, expect, it } from 'vitest'
import { sortByPct, type SheetEntry } from './cheatsheet'

function e(score: number, routeProb: number): SheetEntry {
  return { score, route: [], routeProb, pro: [], proProb: 0, sameAsPro: true }
}

describe('sortByPct', () => {
  it('orders by finish chance, highest first, ties to the higher score', () => {
    const sorted = sortByPct([e(32, 0.3), e(40, 0.4), e(50, 0.1), e(36, 0.4)])
    expect(sorted.map((x) => x.score)).toEqual([40, 36, 32, 50])
  })

  it('does not mutate the input', () => {
    const input = [e(2, 0.1), e(4, 0.2)]
    sortByPct(input)
    expect(input.map((x) => x.score)).toEqual([2, 4])
  })
})
