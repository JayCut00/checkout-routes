<script setup lang="ts">
import { ref } from 'vue'
import { segmentFromInput, type Multiplier } from '../../math/board'
import type { Segment } from '../types/darts'

const emit = defineEmits<{
  score: [segment: Segment]
}>()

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

function multLabel(m: Multiplier): string {
  if (m === 'double') return 'Double'
  if (m === 'triple') return 'Triple'
  return 'Single'
}
</script>

<template>
  <div class="pad" aria-label="Dart score input pad">
    <div class="mult-row" role="radiogroup" aria-label="Multiplier">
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
    </div>

    <p class="pad-hint">
      <span v-if="multiplier === 'single'"></span>
      <span v-else>Now tap a number for <strong class="hint-accent">{{ multLabel(multiplier) }}</strong>.</span>
    </p>

    <div class="num-grid">
      <button
        v-for="n in numbers"
        :key="n"
        type="button"
        class="num-btn"
        @click="enterNumber(n)"
      >
        {{ n }}
      </button>
    </div>

    <div class="special-row">
      <button type="button" class="special-btn" @click="enterOuterBull()">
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
    </div>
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
  min-height: 48px;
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
  margin: 12px 2px 0;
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
  margin-top: 14px;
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
  margin-top: 10px;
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
  background: var(--surface-sunken);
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
.special-btn.bull { background: var(--surface-green); border-color: var(--surface-green-hover); }
.special-btn.bull .special-main { color: var(--text); }
.special-btn.bull .special-sub { color: var(--brass); }
.special-btn.miss { background: transparent; }
.special-main { font-size: 1.05rem; font-weight: 650; }

@media (min-width: 900px) {
  .num-btn {
    min-height: 56px;
    font-size: 1.05rem;
  }
}
</style>
