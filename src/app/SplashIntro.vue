<script setup lang="ts">
/**
 * Launch splash: Stop guessing. → Start finishing. → Outshot (held longest) → (fade) → Let's keep going.
 * "Let's keep going." is for returning users only; new users' splash fades out on "Outshot".
 * For returning users the last line flies (move + scale) into the Home header while the backdrop fades.
 * If the app opened on another screen there is no header to land in, so it simply fades.
 */
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { finishSplash, isReturningUser } from './splash'

/** New users see the intro only; returning users also get "Let's keep going." flying into Home. */
const PHRASES = [
  { text: 'Stop guessing.', accent: false },
  { text: 'Start finishing.', accent: true },
  { text: 'Outshot', accent: false },
  ...(isReturningUser ? [{ text: "Let's keep going.", accent: false }] : []),
]
/** How long each phrase stays before the next one; the brand name stays longest. */
const OUTSHOT_HOLD_MS = 1500
const HOLD_MS = [850, 950, OUTSHOT_HOLD_MS]
/** Time for the last line to settle before it flies to the header (or, for new users, "Outshot" before it fades). */
const SETTLE_MS = isReturningUser ? 900 : OUTSHOT_HOLD_MS
const FLY_MS = 650
const LAST = PHRASES.length - 1

const root = ref<HTMLElement | null>(null)
const step = ref(-1)
const leaving = ref(false)
const flyStyle = ref<Record<string, string> | undefined>(undefined)
const timers: number[] = []

function later(fn: () => void, ms: number): void {
  timers.push(window.setTimeout(fn, ms))
}

function advance(): void {
  step.value += 1
  if (step.value < LAST) later(advance, HOLD_MS[step.value])
  else later(fly, SETTLE_MS)
}

function fly(): void {
  const src = root.value?.querySelector<HTMLElement>('.is-final')
  const target = isReturningUser ? document.getElementById('hero-tagline-final') : null
  if (src && target) {
    const a = src.getBoundingClientRect()
    const b = target.getBoundingClientRect()
    const s = b.width / a.width
    flyStyle.value = {
      transform: `translate(${b.left - a.left}px, ${b.top - a.top}px) scale(${s})`,
      transition: `transform ${FLY_MS}ms cubic-bezier(0.2, 0, 0, 1)`,
    }
  }
  leaving.value = true
  later(finishSplash, FLY_MS + 40)
}

onMounted(() => later(advance, 120))
onBeforeUnmount(() => timers.forEach((t) => window.clearTimeout(t)))
</script>

<template>
  <div ref="root" class="splash" :class="{ leaving, landing: !!flyStyle }" aria-hidden="true">
    <div class="splash-bg"></div>
    <p class="hero-title splash-title">
      <span
        v-for="(p, i) in PHRASES"
        :key="p.text"
        class="splash-phrase"
        :class="{
          'hero-title-accent': p.accent,
          'is-current': i === step,
          'is-past': i < step,
          'is-final': isReturningUser && i === LAST,
        }"
        :style="i === LAST ? flyStyle : undefined"
      >{{ p.text }}</span>
    </p>
  </div>
</template>

<style scoped>
.splash {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  place-items: center;
  padding: 0 24px;
}
.splash.leaving {
  pointer-events: none;
}
.splash-bg {
  position: absolute;
  inset: 0;
  background: var(--bg);
  transition: opacity 650ms cubic-bezier(0.2, 0, 0, 1);
}
.leaving .splash-bg {
  opacity: 0;
}

.splash-title {
  position: relative;
  display: grid;
  margin: 0;
  font-size: clamp(2.3rem, 9.5vw, 3.8rem);
  white-space: nowrap;
}
.splash-phrase {
  grid-area: 1 / 1;
  justify-self: center;
  transform-origin: top left;
  opacity: 0;
  transform: translateY(0.35em);
  filter: blur(10px);
  transition:
    opacity 520ms cubic-bezier(0.2, 0, 0, 1),
    transform 700ms cubic-bezier(0.2, 0, 0, 1),
    filter 520ms cubic-bezier(0.2, 0, 0, 1);
}
.splash-phrase.is-current {
  opacity: 1;
  transform: none;
  filter: blur(0);
}
.splash-phrase.is-past {
  transform: translateY(-0.35em);
}
/* "Start finishing." fades out fully before the last line drifts in, slower. */
.splash-phrase.is-final.is-current {
  transition-duration: 650ms, 800ms, 650ms;
  transition-delay: 300ms;
}
/* No header to land in (app opened on another screen): just fade. */
.leaving:not(.landing) .splash-phrase {
  opacity: 0;
  transition: opacity 600ms ease;
}
</style>
