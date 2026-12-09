<script setup lang="ts">
/**
 * Home header line. On launch the splash (app/SplashIntro.vue) plays the tagline intro and
 * flies "Let's keep going." into this spot; the line stays hidden until it has landed.
 */
import { splashActive } from '../app/splash'
</script>

<template>
  <h1 id="home-title" class="hero-title">
    <span id="hero-tagline-final" class="hero-tagline" :class="{ waiting: splashActive }">Let's keep going.</span>
  </h1>
</template>

<style scoped>
.hero-tagline {
  display: inline-block;
}
.waiting {
  visibility: hidden;
}
</style>
