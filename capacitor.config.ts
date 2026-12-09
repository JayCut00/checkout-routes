import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.jaycut.outshot',
  appName: 'Outshot',
  webDir: 'dist',
  plugins: {
    SystemBars: {
      // Inject --safe-area-inset-* CSS vars (also works on older Android WebViews).
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
      // Light status-bar icons for the dark app background.
      style: 'DARK',
    },
  },
};

export default config;
