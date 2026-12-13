// Backup AI keys. The first key is used until it fails; then the next one answers the same request, and the failed key rests.
// Keys are never logged or sent to the app: a message names only their place in the list.
const REST_MS = { limit: 5 * 60000, refused: 60 * 60000 };

// "a, b" as well as one per line; repeats and blanks are dropped.
export const keyList = (first, more = '') => [...new Set([first, ...String(more).split(/[\s,]+/)].map(k => (k ?? '').trim()).filter(Boolean))];

export function createKeys(keys, { now = Date.now, log = console.warn } = {}) {
  const resting = new Map(); // key and model -> until when; each model has its own limit
  return {
    count: keys.length,
    // ask(key) throws an error with a status. A broken request fails with every key, so only these are tried elsewhere.
    async use(model, ask, signal) {
      const free = keys.filter(k => !(resting.get(k + '|' + model) > now()));
      let last;
      for (const key of free.length ? free : keys) {
        try { return await ask(key); } catch (error) {
          last = error;
          const status = error?.status;
          if (signal?.aborted || ![400, 401, 403, 429, 500, 502, 503].includes(status)) throw error;
          if (status === 429) resting.set(key + '|' + model, now() + REST_MS.limit);
          if (status === 401 || status === 403) resting.set(key + '|' + model, now() + REST_MS.refused);
          if (keys.length > 1) log('AI key ' + (keys.indexOf(key) + 1) + ' of ' + keys.length + ' failed:', status);
        }
      }
      throw last;
    }
  };
}
