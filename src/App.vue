<script setup lang="ts">
import { ref } from 'vue'

const count = ref(0)
</script>

<template>
  <main>
    <h1>Vue + Vite + TypeScript</h1>
    <p>Your project is ready. Start building in <code>src/App.vue</code>.</p>
    <button type="button" @click="count++">Count: {{ count }}</button>
  </main>
</template>
