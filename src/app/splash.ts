/** Launch splash state, shared by the splash overlay (App.vue) and the Home tagline it flies into. */
import { ref } from 'vue'

const reducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** True from app launch until the splash has handed over to the page (once per launch). */
export const splashActive = ref(!reducedMotion)

export function finishSplash(): void {
  splashActive.value = false
}
