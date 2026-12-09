import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  // Relative asset paths: the same build works on a GitHub Pages project URL
  // (https://<user>.github.io/checkout-routes/) and inside the Capacitor app.
  base: './',
  plugins: [vue()],
})
