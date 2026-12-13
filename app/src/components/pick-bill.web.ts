// Upload or photograph a bill in a browser. Photos are made smaller first, which also drops the place and time a phone hides in
// them. A PDF goes as it is.
export const MAX_BYTES = 8 * 1024 * 1024;
export class TooLarge extends Error {}
const LONGEST = 1800; // enough to read small print

async function asText(file: Blob): Promise<string> {
  const url: string = await new Promise((done, fail) => { const r = new FileReader(); r.onload = () => done(String(r.result)); r.onerror = () => fail(r.error); r.readAsDataURL(file); });
  return url.slice(url.indexOf(',') + 1);
}
async function prepare(file: File): Promise<string> {
  if (file.type === 'application/pdf') { if (file.size > MAX_BYTES) throw new TooLarge(); return asText(file); }
  const picture = await createImageBitmap(file), scale = Math.min(1, LONGEST / Math.max(picture.width, picture.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(picture.width * scale); canvas.height = Math.round(picture.height * scale);
  canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
}
const choose = (accept: string, camera: boolean) => new Promise<string | null>((done, fail) => {
  const input = document.createElement('input');
  input.type = 'file'; input.accept = accept; if (camera) input.setAttribute('capture', 'environment');
  input.onchange = () => { const file = input.files?.[0]; if (file) prepare(file).then(done, fail); else done(null); };
  input.oncancel = () => done(null);
  input.click();
});
export const pickBill = () => choose('image/*,application/pdf', false);
export const takePhoto = () => choose('image/*', true);
