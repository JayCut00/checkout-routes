import { describe, expect, it } from 'vitest'
import { chooseCpuAimId, getCpuLevelOrDefault, planCpuTurn } from '../cpuOpponent'
import { getAimTarget } from '../../math/targets'
import { isBustDart } from '../game501'
import type { CpuLevelId } from '../../shared/types/game'

describe('chooseCpuAimId', () => {
  it('always returns a real board target, for every score and darts left', () => {
    for (let score = 0; score <= 501; score++) {
      for (let darts = 1; darts <= 3; darts++) {
        const id = chooseCpuAimId(score, darts)
        expect(getAimTarget(id), `score ${score}, ${darts} darts → ${id}`).toBeTruthy()
      }
    }
  })

  it('scores on treble 20 from big scores', () => {
    expect(chooseCpuAimId(501, 3)).toBe('T20')
    expect(chooseCpuAimId(300, 1)).toBe('T20')
  })

  it('never aims at a treble that would bust', () => {
    for (let score = 2; score <= 501; score++) {
      for (let darts = 1; darts <= 3; darts++) {
        const t = getAimTarget(chooseCpuAimId(score, darts))!
        if (t.kind === 'triple') {
          const left = score - t.bed * 3
          expect(left === 0 || left >= 2, `score ${score} → ${t.id}`).toBe(true)
        }
      }
    }
  })

  it('with one dart left on a non-double finish, sets up instead', () => {
    expect(chooseCpuAimId(41, 1)).toBe('S9')
  })
})

describe('planCpuTurn', () => {
  const levels: CpuLevelId[] = ['beginner', 'pub', 'experienced', 'pro']

  it('plays 1–3 darts and stops on a checkout or bust', () => {
    for (const level of levels) {
      for (const start of [501, 170, 101, 60, 40, 32, 3, 2]) {
        for (let i = 0; i < 15; i++) {
          const { darts } = planCpuTurn(start, level)
          expect(darts.length).toBeGreaterThanOrEqual(1)
          expect(darts.length).toBeLessThanOrEqual(3)
          let score = start
          darts.forEach((d, idx) => {
            const last = idx === darts.length - 1
            if (isBustDart(score, d) || (score - d.score === 0 && d.isDouble)) {
              expect(last).toBe(true)
            } else {
              score -= d.score
            }
          })
        }
      }
    }
  })
})

describe('getCpuLevelOrDefault', () => {
  it('returns known levels and falls back to pub', () => {
    expect(getCpuLevelOrDefault('pro').id).toBe('pro')
    expect(getCpuLevelOrDefault('beginner').id).toBe('beginner')
    expect(getCpuLevelOrDefault('nonsense').id).toBe('pub')
  })
})
