// Upload a bill from the phone: a photo from the gallery or a PDF, chosen in Android's own picker, which needs no permission.
// pick-bill.web.ts does the same in a browser. Returns the file as text, null when nothing was chosen.
import { File } from 'expo-file-system';

export const MAX_BYTES = 8 * 1024 * 1024;
export class TooLarge extends Error {}
export async function pickBill(): Promise<string | null> {
  const picked = await File.pickFileAsync({ mimeTypes: ['image/*', 'application/pdf'] } as any) as any;
  const file = picked?.canceled ? null : picked?.result ?? null;
  if (!file) return null;
  if (file.size > MAX_BYTES) throw new TooLarge();
  return file.base64();
}
// The phone app has its own camera screen (bill-camera.tsx).
export const takePhoto = async (): Promise<string | null> => null;
