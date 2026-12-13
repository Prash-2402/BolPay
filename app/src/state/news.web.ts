const KEY = 'bolpay.news';
export async function lastNews(): Promise<any | null> { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; } }
export function keepNews(news: any) { try { localStorage.setItem(KEY, JSON.stringify(news)); } catch {} }
