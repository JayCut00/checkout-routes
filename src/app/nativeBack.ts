/**
 * Android hardware back button (native app only).
 * Without a listener the app closes on back. Here back walks the in-app history
 * (closes panels/menu, returns to the previous screen) and only exits at the root,
 * per the AGENTS.md back-button rule. In the browser this does nothing.
 */
import { App } from '@capacitor/app'
import { Capacitor, type PluginListenerHandle } from '@capacitor/core'

let handle: PluginListenerHandle | null = null

export async function enableNativeBack(): Promise<void> {
  if (!Capacitor.isNativePlatform() || handle) return
  handle = await App.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) window.history.back()
    else void App.exitApp()
  })
}

export async function disableNativeBack(): Promise<void> {
  await handle?.remove()
  handle = null
}
