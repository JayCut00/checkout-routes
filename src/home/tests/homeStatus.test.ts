import { describe, expect, it } from 'vitest'
import { READINESS_TARGET, isPersonalizedReady, readinessPct, statusLabel, statusNote } from '../homeStatus'

describe('home status', () => {
  it('asks for a baseline first', () => {
    const s = { baselineComplete: false, matchesPlayed: 5 }
    expect(isPersonalizedReady(s)).toBe(false)
    expect(statusLabel(s)).toBe('Baseline needed')
    expect(readinessPct(s)).toBe(12)
  })

  it('counts matches while learning', () => {
    const s = { baselineComplete: true, matchesPlayed: 1 }
    expect(statusLabel(s)).toBe(`Learning 1/${READINESS_TARGET}`)
    expect(statusNote(s)).toBe('2 matches left to unlock your personal cheatsheet.')
    expect(statusNote({ baselineComplete: true, matchesPlayed: 2 })).toBe('1 match left to unlock your personal cheatsheet.')
    expect(readinessPct(s)).toBeCloseTo(33 + 67 / 3)
  })

  it('unlocks after the baseline and enough matches', () => {
    const s = { baselineComplete: true, matchesPlayed: READINESS_TARGET }
    expect(isPersonalizedReady(s)).toBe(true)
    expect(statusLabel(s)).toBe('Personalized ready')
    expect(readinessPct(s)).toBe(100)
  })
})
