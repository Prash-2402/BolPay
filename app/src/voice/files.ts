// Recordings and saved sounds on the phone. files.web.ts does the same in a browser.
import { File, Paths } from 'expo-file-system';

// A recording, ready to send to the server.
export const readRecording = async (uri: string): Promise<{ data: string; mime: string }> => ({ data: await new File(uri).base64(), mime: 'audio/mp4' });
// A sound kept from before, or null.
export function savedSound(name: string): string | null { const file = new File(Paths.cache, name); return file.exists ? file.uri : null; }
export async function saveSound(name: string, bytes: Uint8Array, _mime: string): Promise<string> {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true }); await file.write(bytes);
  return file.uri;
}
