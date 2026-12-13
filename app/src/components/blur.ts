// The blur (expo-blur), loaded only when the installed APK contains it. Without it the panels are simply tinted, so an
// older APK still opens instead of crashing.
import { Platform, View } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

let blur: typeof import('expo-blur') | null = null;
try { if (Platform.OS === 'web' || requireOptionalNativeModule('ExpoBlur')) blur = require('expo-blur'); } catch { blur = null; }
export const BlurView = blur?.BlurView ?? null;
export const BlurTarget: any = blur?.BlurTargetView ?? View;
