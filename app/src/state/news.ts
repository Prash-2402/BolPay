// The last headlines, kept on the phone for when there is no internet. news.web.ts does the same in a browser.
import { File, Paths } from 'expo-file-system';

const file = () => new File(Paths.document, 'news.json');
export async function lastNews(): Promise<any | null> { try { return file().exists ? JSON.parse(await file().text()) : null; } catch { return null; } }
export function keepNews(news: any) { try { const f = file(); f.create({ overwrite: true }); f.write(JSON.stringify(news)); } catch {} }
