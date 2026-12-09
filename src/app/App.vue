<script setup lang="ts">
/** App shell: menu sheet, active view, bottom navigation (with the menu button on the right). State lives in useApp(). */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppIcon from '../shared/components/AppIcon.vue'
import MenuSheet from '../shared/components/MenuSheet.vue'
import HomeView from '../home/HomeView.vue'
import WelcomeView from '../home/WelcomeView.vue'
import BaselineView from '../baseline/BaselineView.vue'
import MatchView from '../501/MatchView.vue'
import CheatsheetView from '../cheatsheet/CheatsheetView.vue'
import { useApp } from './useApp'
import { disableNativeBack, enableNativeBack } from './nativeBack'
import SplashIntro from './SplashIntro.vue'
import { splashActive } from './splash'

const {
  activeScreen,
  closeAllConfirms,
  confirmNewMatch,
  confirmResetAll,
  match,
  showNewMatchConfirm,
  startNewMatch,
  dispose,
  init,
  navItems,
  navigate,
  openWelcome,
  showMenu,
  showResetConfirm,
} = useApp()

/**
 * Screen transitions: tabs slide along the bottom-nav order (shared axis X), Welcome fades through.
 * Off until after the first paint, so launch (and the splash landing on Home) never animates.
 */
const transitionsOn = ref(false)
const transitionName = ref('none')
const TAB_ORDER = ['home', 'baseline', 'match', 'cheatsheet']

watch(activeScreen, (next, prev) => {
  if (!transitionsOn.value) { transitionName.value = 'none'; return }
  const a = TAB_ORDER.indexOf(prev)
  const b = TAB_ORDER.indexOf(next)
  transitionName.value = a < 0 || b < 0 ? 'screen-fade' : b > a ? 'screen-forward' : 'screen-back'
}, { flush: 'sync' })

/** Menu → New match: mid-leg asks first (inline); a finished leg goes straight back to CPU setup. */
function menuNewMatch(): void {
  if (showNewMatchConfirm.value) { showNewMatchConfirm.value = false; return }
  const midLeg = !!match.value && !match.value.leg.winner
  confirmNewMatch()
  if (!midLeg) showMenu.value = false
}

function scrollTop(): void {
  window.scrollTo(0, 0)
}

onMounted(() => {
  init()
  void enableNativeBack()
  requestAnimationFrame(() => requestAnimationFrame(() => { transitionsOn.value = true }))
})
onBeforeUnmount(() => void disableNativeBack())
onBeforeUnmount(dispose)
</script>

<template>
  <div class="app">
    <a class="skip-link" href="#main-content">Skip to content</a>
    <SplashIntro v-if="splashActive" />

    <MenuSheet :open="showMenu" @close="closeAllConfirms">
      <template v-if="activeScreen === 'match' && match">
        <button
          type="button"
          class="menu-row"
          :aria-expanded="showNewMatchConfirm"
          @click="menuNewMatch"
        >
          <AppIcon name="play" class="menu-row-icon" />
          <span class="menu-row-label">New match</span>
        </button>
        <div v-if="showNewMatchConfirm" class="menu-confirm" role="alertdialog" aria-label="New match">
          <p class="menu-confirm-text">Current leg will be lost.</p>
          <div class="menu-confirm-actions">
            <button type="button" class="btn-tonal-sm btn-tonal-muted" @click="showNewMatchConfirm = false">Cancel</button>
            <button type="button" class="btn-tonal-sm" @click="startNewMatch(); showMenu = false">Start new</button>
          </div>
        </div>
      </template>
      <button type="button" class="menu-row" @click="activeScreen === 'welcome' ? closeAllConfirms() : openWelcome()">
        <AppIcon name="info" class="menu-row-icon" />
        <span class="menu-row-label">About Outshot</span>
        <AppIcon name="chevron" :size="18" class="menu-row-chevron" />
      </button>
      <button
        type="button"
        class="menu-row menu-row-danger"
        :aria-expanded="showResetConfirm"
        @click="showResetConfirm = !showResetConfirm"
      >
        <AppIcon name="trash" class="menu-row-icon" />
        <span class="menu-row-label">Reset all data</span>
      </button>
      <div v-if="showResetConfirm" class="menu-confirm" role="alertdialog" aria-label="Reset all data">
        <p class="menu-confirm-text">Delete your baseline, learning, matches and cheatsheet? This can't be undone.</p>
        <div class="menu-confirm-actions">
          <button type="button" class="btn-tonal-sm btn-tonal-muted" @click="showResetConfirm = false">Cancel</button>
          <button type="button" class="btn-tonal-sm text-danger" @click="confirmResetAll">Reset everything</button>
        </div>
      </div>
    </MenuSheet>

    <main id="main-content" class="content no-topbar">
      <Transition :name="transitionName" mode="out-in" @after-leave="scrollTop">
        <HomeView v-if="activeScreen === 'home'" key="home" />
        <WelcomeView v-else-if="activeScreen === 'welcome'" key="welcome" />
        <BaselineView v-else-if="activeScreen === 'baseline'" key="baseline" />
        <MatchView v-else-if="activeScreen === 'match'" key="match" />
        <CheatsheetView v-else key="cheatsheet" />
      </Transition>
    </main>

    <nav class="bottom-nav" aria-label="Primary">
      <button
        v-for="item in navItems"
        :key="`bottom-${item.id}`"
        type="button"
        class="nav-item"
        :class="{ active: activeScreen === item.id }"
        :aria-current="activeScreen === item.id ? 'page' : undefined"
        @click="navigate(item.id)"
      >
        <span class="nav-icon" aria-hidden="true">
          <AppIcon v-if="item.icon === 'home'" name="home" />
          <AppIcon v-else-if="item.icon === 'target'" name="target" />
          <AppIcon v-else-if="item.icon === 'play'" name="play" />
          <AppIcon v-else name="scroll" />
        </span>
        <span class="nav-label">{{ item.label }}</span>
      </button>
      <button
        type="button"
        class="nav-item"
        :class="{ active: showMenu }"
        aria-haspopup="dialog"
        :aria-expanded="showMenu"
        @click="showMenu = true"
      >
        <span class="nav-icon" aria-hidden="true"><AppIcon name="menu" /></span>
        <span class="nav-label">Menu</span>
      </button>
    </nav>
  </div>
</template>
