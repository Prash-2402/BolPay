// On a laptop the app stays as wide as a phone, in the middle of the window.
import { Platform, useWindowDimensions } from 'react-native';

export const ON_WEB = Platform.OS === 'web';
export const PHONE_WIDTH = 460;
export function useScreenSize() { const w = useWindowDimensions(); return ON_WEB ? { ...w, width: Math.min(w.width, PHONE_WIDTH) } : w; }
