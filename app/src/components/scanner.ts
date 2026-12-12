// The camera (expo-camera), loaded only when the installed APK contains it, so older APKs simply show no scan button.
import { requireOptionalNativeModule } from 'expo';

let camera: typeof import('expo-camera') | null = null;
try { if (requireOptionalNativeModule('ExpoCamera')) camera = require('expo-camera'); } catch { camera = null; }
export const scanner = camera;
