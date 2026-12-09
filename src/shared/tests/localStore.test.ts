import { beforeEach, describe, expect, it } from 'vitest'
import {
  STORAGE_KEYS, isMatchCounted, loadActiveMatch, loadCheatsheet, loadProfile, loadSettings,
  markMatchCounted, resetAllData, saveActiveMatch, saveProfile,
} from '../storage/localStore'
import { createMatch } from '../../501/game501'
import { createDefaultProfile } from '../profile'

// Minimal in-memory localStorage for the node test environment.
class MemoryStorage {
  private data = new Map<string, string>()
  failWrites = false
  getItem(k: string) { return this.data.has(k) ? this.data.get(k)! : null }
  setItem(k: string, v: string) { if (this.failWrites) throw new Error('QuotaExceededError'); this.data.set(k, v) }
  removeItem(k: string) { this.data.delete(k) }
  clear() { this.data.clear() }
}
const store = new MemoryStorage()
;(globalThis as unknown as { localStorage: MemoryStorage }).localStorage = store

beforeEach(() => { store.clear(); store.failWrites = false })

describe('localStore', () => {
  it('falls back to defaults on missing or corrupt data', () => {
    expect(loadSettings().hasSeenWelcome).toBe(false)
    store.setItem('outshot.profile.v1', '{not json')
    expect(loadProfile().baselineComplete).toBe(false)
    store.setItem('outshot.cheatsheet.v1', '{"sheet":{"version":2},"filter":"nope"}')
    expect(loadCheatsheet()).toEqual({ sheet: null, filter: 'all' })
  })

  it('migrates older profiles without match learning fields', () => {
    const old = { ...createDefaultProfile(), baselineComplete: true } as Record<string, unknown>
    delete old.matchSamples
    delete old.learnedMatchIds
    store.setItem('outshot.profile.v1', JSON.stringify(old))
    const p = loadProfile()
    expect(p.baselineComplete).toBe(true)
    expect(p.matchSamples).toEqual([])
    expect(p.learnedMatchIds).toEqual([])
  })

  it('round-trips a match and drops a corrupt one', () => {
    const m = createMatch('pub')
    saveActiveMatch(m)
    expect(loadActiveMatch()?.matchId).toBe(m.matchId)
    store.setItem('outshot.match.v1', JSON.stringify({ ...m, leg: { ...m.leg, humanScore: 9999 } }))
    expect(loadActiveMatch()).toBeNull()
    expect(store.getItem('outshot.match.v1')).toBeNull()
  })

  it('does not throw when storage is full', () => {
    store.failWrites = true
    expect(() => saveProfile(createDefaultProfile())).not.toThrow()
    expect(() => markMatchCounted('m1')).not.toThrow()
  })

  it('tracks counted matches and resets everything', () => {
    markMatchCounted('m1')
    expect(isMatchCounted('m1')).toBe(true)
    saveProfile(createDefaultProfile())
    resetAllData()
    for (const k of STORAGE_KEYS) expect(store.getItem(k)).toBeNull()
  })
})
