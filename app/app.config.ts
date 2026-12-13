import type { ExpoConfig } from 'expo/config';

// APP_VARIANT=development allows plain http to the laptop server; other builds are HTTPS only.
const dev = process.env.APP_VARIANT === 'development';

const config: ExpoConfig = {
  name: dev ? 'BolPay Dev' : 'BolPay',
  slug: 'bolpay',
  scheme: 'bolpay',
  version: '0.1.0',
  // Android, plus the website (npm run build:web sets WEB_PREVIEW=1).
  platforms: process.env.WEB_PREVIEW === '1' ? ['android', 'web'] : ['android'],
  icon: './assets/icon.png',
  web: { output: 'single', bundler: 'metro', favicon: './assets/icon.png', name: 'BolPay' },
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  android: {
    package: dev ? 'com.bolpay.app.dev' : 'com.bolpay.app',
    adaptiveIcon: { foregroundImage: './assets/icon-front.png', backgroundColor: '#461222' },
    permissions: ['RECORD_AUDIO'],
    // Firebase file for push; add it at app/google-services.json (see IMPLEMENTATION.md progress log).
    ...(require('fs').existsSync(__dirname + '/google-services.json') ? { googleServicesFile: './google-services.json' } : {})
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    'expo-notifications',
    'expo-local-authentication',
    ['expo-audio', { recordAudioAndroid: true, microphonePermission: 'BolPay listens only while you hold the mic.' }],
    ['expo-camera', { recordAudioAndroid: false }], // scanning invites only
    ['expo-speech-recognition', { androidSpeechServicePackages: ['com.google.android.googlequicksearchbox', 'com.google.android.tts'] }],
    ['./plugins/with-upi-queries.js', { cleartext: dev }]
  ],
  owner: 'prash2428',
  updates: { url: 'https://u.expo.dev/4b3b0bb8-0e71-47c5-8288-374a4d919cd8' },
  runtimeVersion: { policy: 'appVersion' },
  extra: { eas: { projectId: '4b3b0bb8-0e71-47c5-8288-374a4d919cd8' } },
  experiments: { typedRoutes: false }
};

export default config;
