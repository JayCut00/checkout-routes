<script setup lang="ts">
/**
 * Bottom-sheet menu (opened from the top-right hamburger).
 * Closes on scrim tap, Esc, swipe-down on the handle area, and the phone back
 * button (App.vue gives it a history entry like the confirm panels).
 * Planned items (not built yet): Settings, Rate the app, About.
 */
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()

const sheetEl = ref<HTMLElement | null>(null)
const dragY = ref(0)
let startY: number | null = null
let returnFocus: HTMLElement | null = null

function onKey(e: KeyboardEvent): void {
  if (e.key === 'Escape') emit('close')
}

watch(
  () => props.open,
  async (open) => {
    if (open) {
      returnFocus = document.activeElement as HTMLElement | null
      document.addEventListener('keydown', onKey)
      await nextTick()
      sheetEl.value?.focus()
    } else {
      document.removeEventListener('keydown', onKey)
      dragY.value = 0
      returnFocus?.focus?.()
    }
  },
)

onBeforeUnmount(() => document.removeEventListener('keydown', onKey))

/* Swipe down on the grab area to dismiss. */
function onPointerDown(e: PointerEvent): void {
  startY = e.clientY
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}
function onPointerMove(e: PointerEvent): void {
  if (startY === null) return
  dragY.value = Math.max(0, e.clientY - startY)
}
function onPointerUp(): void {
  if (startY === null) return
  startY = null
  if (dragY.value > 80) emit('close')
  dragY.value = 0
}
</script>

<template>
  <Transition name="sheet">
    <div v-if="open" class="sheet-root">
      <div class="scrim" aria-hidden="true" @click="emit('close')"></div>
      <div
        ref="sheetEl"
        class="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="menu-sheet-title"
        tabindex="-1"
        :style="dragY ? { transform: `translateY(${dragY}px)`, transition: 'none' } : undefined"
      >
        <div
          class="grab"
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
          @pointercancel="onPointerUp"
        >
          <span class="handle" aria-hidden="true"></span>
          <h2 id="menu-sheet-title" class="sheet-title">Menu</h2>
        </div>

        <nav class="sheet-body" aria-label="App menu">
          <!-- Planned: Settings, Rate the app, About (not built yet). -->
          <slot />
        </nav>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.sheet-root {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.scrim {
  position: absolute;
  inset: 0;
  background: rgba(10, 12, 11, 0.6);
}
.sheet {
  position: relative;
  width: 100%;
  max-width: 560px;
  min-height: 34vh;
  max-height: 85vh;
  overflow-y: auto;
  padding: 0 max(20px, env(safe-area-inset-right, 0px)) calc(24px + env(safe-area-inset-bottom, 0px)) max(20px, env(safe-area-inset-left, 0px));
  background: var(--surface-sunken);
  border: 1px solid var(--line-strong);
  border-bottom: 0;
  border-radius: 28px 28px 0 0;
  box-shadow: 0 -12px 40px rgba(0, 0, 0, 0.35);
  outline: none;
  transition: transform 260ms var(--ease);
}
.grab {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 12px 0 8px;
  touch-action: none;
  cursor: grab;
}
.handle {
  width: 44px;
  height: 5px;
  border-radius: 999px;
  background: var(--line-strong);
}
.sheet-title {
  margin: 18px 0 4px;
  font-size: 1.3rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--text);
}
.sheet-body {
  display: grid;
  gap: 8px;
  margin-top: 12px;
}

/* Slide up / fade scrim (instant with reduced motion via global rule). */
.sheet-enter-active,
.sheet-leave-active {
  transition: opacity 240ms var(--ease);
}
.sheet-enter-active .sheet,
.sheet-leave-active .sheet {
  transition: transform 280ms var(--ease);
}
.sheet-enter-from,
.sheet-leave-to {
  opacity: 0;
}
.sheet-enter-from .sheet,
.sheet-leave-to .sheet {
  transform: translateY(100%);
}

@media (min-width: 900px) {
  .sheet { margin-bottom: 24px; border-radius: 28px; border-bottom: 1px solid var(--line-strong); }
}
</style>
