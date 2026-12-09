<script setup lang="ts">
/** Welcome / About: first-run intro, also opened from the menu. */
import { useApp } from '../app/useApp'

const {
  goHome,
  startBaseline,
  welcomeFirstRun,
} = useApp()
</script>

<template>
  <section class="screen" aria-labelledby="welcome-title">
    <p class="kicker">Welcome</p>
    <h1 id="welcome-title" class="hero-title">
      Stop guessing.
      <span class="hero-title-accent">Start finishing.</span>
    </h1>
    <p class="page-lead">
      Outshot is for players who struggle with pro checkouts. It learns your accuracy from real throws and suggests routes you can actually hit.
    </p>

    <div class="steps">
      <div class="step">
        <span class="step-index">01</span>
        <div class="step-body">
          <h2 class="step-title">Set a baseline</h2>
          <p class="step-text">Throw the random segments Outshot suggests. Enter what you actually hit.</p>
        </div>
      </div>
      <div class="step">
        <span class="step-index">02</span>
        <div class="step-body">
          <h2 class="step-title">Play 501</h2>
          <p class="step-text">Single in, double out, against a CPU. Enter each dart on the score pad.</p>
        </div>
      </div>
      <div class="step">
        <span class="step-index">03</span>
        <div class="step-body">
          <h2 class="step-title">Get your checkouts</h2>
          <p class="step-text">Outshot infers your likely aim from the score and compares it to your real darts. No aim input needed.</p>
        </div>
      </div>
    </div>

    <!-- Only on the first-launch welcome; opened as "About" from the menu the page is info only. -->
    <div v-if="welcomeFirstRun" class="page-actions">
      <button type="button" class="btn-primary" @click="startBaseline">Start baseline</button>
      <button type="button" class="btn-ghost" @click="goHome">Back home</button>
    </div>
  </section>
</template>
