import type { CapacitorConfig } from '@capacitor/cli';

const serverUrl = process.env.CAPACITOR_SERVER_URL || 'https://your-domain.com';

const config: CapacitorConfig = {
  appId: 'com.ayngarantex.app',
  appName: 'Ayngaran Tex',
  webDir: 'capacitor-www',
  server: {
    url: serverUrl,
    cleartext: serverUrl.startsWith('http://'),
  },
  android: {
    allowMixedContent: serverUrl.startsWith('http://'),
  },
};

export default config;
