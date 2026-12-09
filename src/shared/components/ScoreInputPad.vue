<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { segmentFromInput, type Multiplier } from '../../math/board'
import type { Segment } from '../types/darts'
import { useApp } from '../../app/useApp'
import AppIcon from './AppIcon.vue'
import { DIGIT_WAIT_MS, flushDigits, pushDigit, type PadAction } from './padKeys'

const props = defineProps<{
  /** 501: show the undo arrow and Submit button on the pad, and enable Enter = submit. */
  canSubmit?: boolean
  /** Whether there is a dart to undo (greys out the undo arrow). */
  canUndo?: boolean
}>()

const emit = defineEmits<{
  score: [segment: Segment]
  undo: []
  submit: []
}>()

const { showMenu, showNewMatchConfirm, showResetConfirm, showRetakeConfirm, showShortcuts } = useApp()

const multiplier = ref<Multiplier>('single')

const numbers = Array.from({ length: 20 }, (_, i) => i + 1)

function setMultiplier(next: Multiplier): void {
  multiplier.value = multiplier.value === next ? 'single' : next
}

function enterNumber(n: number): void {
  emit('score', segmentFromInput(multiplier.value, n))
  multiplier.value = 'single'
}

function enterOuterBull(): void {
  emit('score', segmentFromInput('single', 25))
  multiplier.value = 'single'
}

function enterBull(): void {
  emit('score', segmentFromInput('double', 50))
  multiplier.value = 'single'
}

function enterMiss(): void {
  emit('score', segmentFromInput('single', 0))
  multiplier.value = 'single'
}

/* ---------- Keyboard entry ---------- */
const pending = ref('')
let pendingTimer: number | null = null

function clearPendingTimer(): void {
  if (pendingTimer !== null) window.clearTimeout(pendingTimer)
  pendingTimer = null
}

function run(actions: PadAction[]): void {
  for (const a of actions) {
    if (a.kind === 'number') enterNumber(a.n)
    else if (a.kind === 'outer') enterOuterBull()
    else enterMiss()
  }
}

function flushPending(): void {
  clearPendingTimer()
  const buffer = pending.value
  pending.value = ''
  run(flushDigits(buffer))
}

function typeDigit(d: string): void {
  clearPendingTimer()
  const r = pushDigit(pending.value, d)
  pending.value = r.buffer
  run(r.actions)
  if (r.buffer) pendingTimer = window.setTimeout(flushPending, DIGIT_WAIT_MS)
}

function cancelPending(): void {
  clearPendingTimer()
  pending.value = ''
}

function isTypingTarget(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null
  return !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))
}

function onKey(e: KeyboardEvent): void {
  if (e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target)) return
  const key = e.key

  if (key === '?') {
    e.preventDefault()
    showShortcuts.value = !showShortcuts.value
    return
  }
  if (showShortcuts.value) {
    if (key === 'Escape') { e.preventDefault(); showShortcuts.value = false }
    return
  }
  // Leave other open panels (menu, confirms) and focused buttons to their own keys.
  if (showMenu.value || showNewMatchConfirm.value || showResetConfirm.value || showRetakeConfirm.value) return

  if (/^[0-9]$/.test(key)) { e.preventDefault(); typeDigit(key); return }
  switch (key.toLowerCase()) {
    case 's': cancelPending(); multiplier.value = 'single'; break
    case 'd': cancelPending(); setMultiplier('double'); break
    case 't': cancelPending(); setMultiplier('triple'); break
    case 'b': cancelPending(); enterBull(); break
    case 'o': cancelPending(); enterOuterBull(); break
    case 'm': cancelPending(); enterMiss(); break
    case 'backspace':
      if (pending.value) cancelPending()
      else emit('undo')
      break
    case 'enter':
      // Enter always means submit here; Space still presses a focused button.
      if (pending.value) flushPending()
      else if (props.canSubmit) emit('submit')
      break
    case 'escape':
      if (!pending.value && multiplier.value === 'single') return
      cancelPending(); multiplier.value = 'single'
      break
    default:
      return
  }
  e.preventDefault()
}

onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  clearPendingTimer()
  showShortcuts.value = false
})

</script>

<template>
  <div class="pad" aria-label="Dart score input pad">
    <div class="mult-row" :class="{ 'with-undo': canSubmit }" role="radiogroup" aria-label="Multiplier">
      <button
        type="button"
        class="mult-btn"
        :class="{ active: multiplier === 'single' }"
        :aria-pressed="multiplier === 'single'"
        @click="setMultiplier('single')"
      >
        Single
      </button>
      <button
        type="button"
        class="mult-btn"
        :class="{ active: multiplier === 'double' }"
        :aria-pressed="multiplier === 'double'"
        @click="setMultiplier('double')"
      >
        Double
      </button>
      <button
        type="button"
        class="mult-btn"
        :class="{ active: multiplier === 'triple' }"
        :aria-pressed="multiplier === 'triple'"
        @click="setMultiplier('triple')"
      >
        Triple
      </button>
      <button
        v-if="canSubmit"
        type="button"
        class="undo-btn"
        aria-label="Undo dart"
        :disabled="!canUndo"
        @click="cancelPending(); emit('undo')"
      >
        <AppIcon name="undo" :size="22" />
      </button>
    </div>

    <div class="num-grid">
      <button
        v-for="n in numbers"
        :key="n"
        type="button"
        class="num-btn"
        :class="{ pending: pending === String(n) }"
        @click="cancelPending(); enterNumber(n)"
      >
        {{ n }}
      </button>
    </div>

    <div class="special-row" :class="{ 'with-submit': canSubmit }">
      <button type="button" class="special-btn outer-bull" @click="enterOuterBull()">
        <span class="special-main">25</span>
        <span class="special-sub">Outer bull</span>
      </button>
      <button type="button" class="special-btn bull" @click="enterBull()">
        <span class="special-main">Bull</span>
        <span class="special-sub">Double</span>
      </button>
      <button type="button" class="special-btn miss" @click="enterMiss()">
        <span class="special-main">Miss</span>
        <span class="special-sub">0</span>
      </button>
      <button v-if="canSubmit" type="button" class="special-btn submit-btn" @click="flushPending(); emit('submit')">
        <span class="special-main">Submit</span>
      </button>
    </div>

    <Teleport to="body">
      <Transition name="kbd-sheet">
        <div v-if="showShortcuts" class="kbd-overlay" @click.self="showShortcuts = false">
          <div class="kbd-card" role="dialog" aria-modal="true" aria-labelledby="kbd-title">
            <div class="kbd-head">
              <h2 id="kbd-title" class="kbd-title">Keyboard</h2>
              <button type="button" class="kbd-close" aria-label="Close" @click="showShortcuts = false">✕</button>
            </div>
            <dl class="kbd-list">
              <div><dt><kbd>1</kbd>–<kbd>20</kbd></dt><dd>Number</dd></div>
              <div><dt><kbd>S</kbd> <kbd>D</kbd> <kbd>T</kbd></dt><dd>Single · Double · Triple</dd></div>
              <div><dt><kbd>25</kbd> <kbd>O</kbd></dt><dd>Outer bull</dd></div>
              <div><dt><kbd>B</kbd></dt><dd>Bull</dd></div>
              <div><dt><kbd>0</kbd> <kbd>M</kbd></dt><dd>Miss</dd></div>
              <div><dt><kbd>⌫</kbd></dt><dd>Undo</dd></div>
              <div v-if="props.canSubmit"><dt><kbd>Enter</kbd></dt><dd>Submit turn</dd></div>
              <div><dt><kbd>Esc</kbd></dt><dd>Clear</dd></div>
              <div><dt><kbd>?</kbd></dt><dd>This sheet</dd></div>
            </dl>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.pad {
  width: 100%;
}
.mult-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.mult-btn {
  min-height: 38px;
  border-radius: 14px;
  border: 1px solid var(--line-strong);
  background: var(--surface-sunken);
  color: var(--text-secondary);
  font-size: 0.9rem;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 160ms ease, border-color 160ms ease, color 160ms ease;
}
.mult-btn.active {
  background: var(--surface-elevated);
  border-color: var(--surface-green-hover);
  color: var(--text);
}
.pad-hint {
  margin: 6px 2px 0;
  min-height: 1.25em;
  font-size: 0.82rem;
  color: var(--text-muted);
}
.hint-accent {
  color: var(--brass);
}
.num-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
  margin-top: 6px;
}
.num-btn {
  min-height: 52px;
  border: 0;
  border-radius: 14px;
  background: var(--surface);
  color: var(--text);
  font-size: 1rem;
  font-weight: 650;
  cursor: pointer;
  transition: background-color 120ms ease, transform 120ms ease;
}
.num-btn:hover {
  background: var(--surface-elevated);
}
.num-btn:active {
  transform: translateY(1px);
  background: var(--surface-elevated);
}
.special-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin-top: 8px;
}
.special-btn {
  min-height: 56px;
  border-radius: 14px;
  border: 1px solid var(--line-strong);
  background: var(--surface-sunken);
  color: var(--text);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  cursor: pointer;
}
.special-btn.bull {
  border-color: rgba(180, 154, 98, 0.35);
  background: var(--background-bull);
}
.special-btn.miss {
  background: var(--surface-sunken);
  color: var(--text-secondary);
}
.special-main {
  font-size: 0.98rem;
  font-weight: 750;
  line-height: 1.1;
}
.special-sub {
  font-size: 0.67rem;
  font-weight: 600;
  color: var(--text-muted);
  letter-spacing: 0.02em;
}
.special-btn.bull .special-sub {
  color: var(--brass);
}

.mult-btn:focus-visible,
.num-btn:focus-visible,
.special-btn:focus-visible {
  outline: 2px solid var(--brass);
  outline-offset: 2px;
}

/* Dark Academia: sans controls (brief §4), brass selection, graphite keys. */
.mult-btn, .num-btn, .special-btn {
  border-radius: var(--radius-md);
  transition: background-color var(--dur-fast) var(--ease), border-color var(--dur-fast) var(--ease), color var(--dur-fast) var(--ease), transform 120ms var(--ease);
}
.mult-btn { background: transparent; border-color: var(--line-strong); color: var(--text-secondary); }
.mult-btn.active {
  background: var(--brass-soft);
  border-color: var(--brass);
  color: var(--text);
}
.num-btn {
  background: var(--surface-sunken);
  border: 1px solid var(--line);
  font-size: 1.2rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.num-btn:hover { background: var(--surface); }
.num-btn:active { background: var(--surface-elevated); }
.special-btn { background: var(--surface-sunken); border-color: var(--line-strong); }
.special-btn.outer-bull { background: var(--background-outer-bull); border-color: var(--background-outer-bull-border); }
.special-btn.outer-bull .special-sub { color: var(--text-secondary); }
.special-btn.bull { background: var(--background-bull); border-color: var(--background-bull); }
.special-btn.bull .special-main { color: var(--text); }
.special-btn.bull .special-sub { color: var(--brass); }
.special-btn.miss { background: transparent; }
.special-main { font-size: 1.05rem; font-weight: 650; }

/* 501 layout: undo arrow beside the multipliers; 25 · Bull · Miss · Submit in one row. */
.mult-row.with-undo { grid-template-columns: repeat(3, minmax(0, 1fr)) 48px; }
.undo-btn {
  min-height: 48px; display: grid; place-items: center;
  border-radius: var(--radius-md); border: 1px solid var(--line-strong);
  background: transparent; color: var(--text-secondary); cursor: pointer;
}
.undo-btn:hover:not(:disabled) { background: var(--surface); color: var(--text); }
.undo-btn:disabled { color: var(--disabled); border-color: var(--line); cursor: default; }
.undo-btn:focus-visible { outline: 2px solid var(--brass); outline-offset: 2px; }
.special-row.with-submit { grid-template-columns: repeat(3, minmax(0, 1fr)) minmax(0, 1.35fr); gap: 6px; }
.special-row.with-submit .special-main { font-size: 0.95rem; }
.special-row.with-submit .special-sub { font-size: 0.62rem; }
.special-btn.submit-btn { background: var(--brass); border-color: var(--brass); color: var(--on-brass); }
.special-btn.submit-btn:hover { background: var(--brass-bright); border-color: var(--brass-bright); }
.special-btn.submit-btn .special-main { font-weight: 700; }

/* Keyboard: a lone 1 or 2 waiting for its second digit. */
.num-btn.pending { background: var(--brass-soft); border-color: var(--brass); color: var(--text); }

/* Shortcut sheet: overlay over the current screen. */
.kbd-overlay {
  position: fixed; inset: 0; z-index: 90;
  display: grid; place-items: center; padding: 24px;
  background: rgba(10, 12, 11, 0.6);
}
.kbd-card {
  width: min(360px, 100%); padding: 18px 20px 20px;
  border-radius: 20px; background: var(--surface); border: 1px solid var(--line-strong);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.4);
}
.kbd-head { display: flex; justify-content: space-between; align-items: center; }
.kbd-title { margin: 0; font-size: 1.05rem; font-weight: 650; color: var(--text); }
.kbd-close {
  width: 48px; height: 48px; margin: -10px -12px -10px 0; border: 0; border-radius: 50%;
  background: transparent; color: var(--text-muted); font-size: 1rem; cursor: pointer;
}
.kbd-close:hover { color: var(--text); background: var(--surface-elevated); }
.kbd-close:focus-visible { outline: 2px solid var(--brass); outline-offset: -2px; }
.kbd-list { margin: 10px 0 0; display: flex; flex-direction: column; gap: 8px; }
.kbd-list div { display: flex; justify-content: space-between; align-items: center; gap: 16px; }
.kbd-list dt { color: var(--text-muted); font-size: 0.8rem; white-space: nowrap; }
.kbd-list dd { margin: 0; color: var(--text-secondary); font-size: 0.88rem; text-align: right; }
kbd {
  display: inline-block; min-width: 1.6em; padding: 2px 6px; border-radius: 6px;
  background: var(--surface-sunken); border: 1px solid var(--line-strong); border-bottom-width: 2px;
  color: var(--text); font-family: inherit; font-size: 0.8rem; font-weight: 650; text-align: center;
}
.kbd-sheet-enter-active, .kbd-sheet-leave-active { transition: opacity 140ms ease; }
.kbd-sheet-enter-active .kbd-card { transition: transform 180ms cubic-bezier(0.05, 0.7, 0.1, 1); }
.kbd-sheet-enter-from, .kbd-sheet-leave-to { opacity: 0; }
.kbd-sheet-enter-from .kbd-card { transform: scale(0.95); }
@media (prefers-reduced-motion: reduce) {
  .kbd-sheet-enter-from .kbd-card { transform: none; }
}

@media (min-width: 900px) {
  .num-btn {
    min-height: 56px;
    font-size: 1.05rem;
  }
}
</style>
