// Registers this phone for push (Expo push token -> POST /api/me/push-token). Fails quietly until
// Firebase is set up (google-services.json + FCM key in EAS); the app works without push.
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { api } from '../api/client';

if (Platform.OS !== 'web') Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false })
});

export async function registerPush() {
  if (Platform.OS === 'web') return; // phones only
  try {
    if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('default', { name: 'BolPay', importance: Notifications.AndroidImportance.MAX });
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return;
    const projectId = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
    if (!projectId) return;
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    await api('/api/me/push-token', { method: 'POST', body: JSON.stringify({ token }) });
  } catch { /* push not set up yet */ }
}
