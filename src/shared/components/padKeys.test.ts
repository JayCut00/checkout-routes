import { describe, expect, it } from 'vitest'
import { flushDigits, pushDigit } from './padKeys'

function type(keys: string): { actions: unknown[]; buffer: string } {
  let buffer = ''
  const actions: unknown[] = []
  for (const k of keys) {
    const r = pushDigit(buffer, k)
    actions.push(...r.actions)
    buffer = r.buffer
  }
  return { actions, buffer }
}

describe('pad digit entry', () => {
  it('enters 3–9 immediately', () => {
    expect(type('7')).toEqual({ actions: [{ kind: 'number', n: 7 }], buffer: '' })
  })

  it('holds 1 and 2 for a second digit', () => {
    expect(type('1')).toEqual({ actions: [], buffer: '1' })
    expect(flushDigits('1')).toEqual([{ kind: 'number', n: 1 }])
    expect(flushDigits('')).toEqual([])
  })

  it('combines 10–19, 20 and 25', () => {
    expect(type('10').actions).toEqual([{ kind: 'number', n: 10 }])
    expect(type('19').actions).toEqual([{ kind: 'number', n: 19 }])
    expect(type('20').actions).toEqual([{ kind: 'number', n: 20 }])
    expect(type('25').actions).toEqual([{ kind: 'outer' }])
  })

  it('treats a lone 0 as a miss', () => {
    expect(type('0').actions).toEqual([{ kind: 'miss' }])
  })

  it('splits 2 followed by an invalid second digit', () => {
    expect(type('27')).toEqual({ actions: [{ kind: 'number', n: 2 }, { kind: 'number', n: 7 }], buffer: '' })
    expect(type('21')).toEqual({ actions: [{ kind: 'number', n: 2 }], buffer: '1' })
  })
})
