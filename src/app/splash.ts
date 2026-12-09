/** Launch splash state, shared by the splash overlay (App.vue) and the Home tagline it flies into. */
import { ref } from 'vue'
import { loadSettings } from '../shared/storage/localStore'

const reducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** True from app launch until the splash has handed over to the page (once per launch). */
export const splashActive = ref(!reducedMotion)

/** Whether this launch is by a returning user (has been past the welcome before), read once at startup. */
export const isReturningUser = (() => {
  if (typeof window === 'undefined') return false
  try {
    return loadSettings().hasSeenWelcome
  } catch {
    return false
  }
})()

export function finishSplash(): void {
  splashActive.value = false
}
