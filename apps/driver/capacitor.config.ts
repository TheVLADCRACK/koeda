import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.koeda.driver',
  appName: 'Koeda',
  webDir: 'dist',
  android: { allowMixedContent: false },
  plugins: { PushNotifications: { presentationOptions: ['badge', 'sound', 'alert'] } },
};

export default config;
