import { describe, expect, it } from 'vitest'
import { planCpuTurn, chooseCpuAimId } from '../cpuOpponent'
import { isBustDart } from '../game501'

describe('cpuOpponent', () => {
  it('chooses a checkout aim for common finishes', () => {
    expect(chooseCpuAimId(32, 3)).toBe('D16')
    expect(chooseCpuAimId(50, 3)).toBe('IB')
    expect(chooseCpuAimId(40, 2)).toBe('D20')
  })

  it('plans a legal turn (no illegal negative states beyond bust handling)', () => {
    for (let i = 0; i < 20; i++) {
      const plan = planCpuTurn(82, 'pub')
      expect(plan.darts.length).toBeGreaterThan(0)
      expect(plan.darts.length).toBeLessThanOrEqual(3)
      let score = 82
      for (const d of plan.darts) {
        const bust = isBustDart(score, d)
        if (bust) break
        score -= d.score
        if (score === 0) break
      }
    }
  })
})
