import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'cn.transmigrator.guide',
  appName: '穿越者指南',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
    backgroundColor: '#0E0F13',
  },
  ios: {
    backgroundColor: '#0E0F13',
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      backgroundColor: '#0E0F13',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
  },
};

export default config;
