/**
 * Keyboard digit entry for the score pad. "1" and "2" wait briefly for a second digit
 * (10–19, 20, 25); every other digit enters at once. "0" on its own is a miss.
 */

export type PadAction =
  | { kind: 'number'; n: number }
  | { kind: 'outer' }
  | { kind: 'miss' }

export interface DigitResult {
  actions: PadAction[]
  /** Pending digit still waiting for a possible second digit ('' when none). */
  buffer: string
}

/** How long a lone "1" or "2" waits for a second digit before it is entered. */
export const DIGIT_WAIT_MS = 600

export function pushDigit(buffer: string, d: string): DigitResult {
  if (buffer === '1') return { actions: [{ kind: 'number', n: 10 + Number(d) }], buffer: '' }
  if (buffer === '2') {
    if (d === '0') return { actions: [{ kind: 'number', n: 20 }], buffer: '' }
    if (d === '5') return { actions: [{ kind: 'outer' }], buffer: '' }
    // Not a valid second digit: enter the 2, then treat this digit as a fresh one.
    const next = pushDigit('', d)
    return { actions: [{ kind: 'number', n: 2 }, ...next.actions], buffer: next.buffer }
  }
  if (d === '0') return { actions: [{ kind: 'miss' }], buffer: '' }
  if (d === '1' || d === '2') return { actions: [], buffer: d }
  return { actions: [{ kind: 'number', n: Number(d) }], buffer: '' }
}

/** Enter whatever is pending (on timeout or Enter). */
export function flushDigits(buffer: string): PadAction[] {
  return buffer ? [{ kind: 'number', n: Number(buffer) }] : []
}
