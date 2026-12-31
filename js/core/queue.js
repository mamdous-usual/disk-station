// Parsing and presets for the request queue.

export const MAX_REQUESTS = 40;

export const PRESETS = Object.freeze([
  { id: 'textbook', name: 'Textbook queue', head: 53, requests: [98, 183, 37, 122, 14, 124, 65, 67] },
  { id: 'sequential', name: 'Sequential read', head: 20, requests: [24, 25, 26, 27, 28, 29, 30, 31] },
  { id: 'pingpong', name: 'Edge ping-pong', head: 100, requests: [5, 195, 10, 190, 15, 185, 20, 180] },
  { id: 'cluster', name: 'Busy cluster + one far', head: 50, requests: [52, 48, 55, 45, 190, 53, 47, 51] },
  { id: 'edges', name: 'Duplicates and edges', head: 100, requests: [100, 0, 199, 60, 60, 140] },
]);

/** Accepts commas, spaces, semicolons or new lines between whole numbers. */
export function parseQueue(text, maxTrack) {
  const tokens = String(text).split(/[\s,;]+/).filter(Boolean);
  if (!tokens.length) return { requests: [], error: 'Add at least one track number.' };
  if (tokens.length > MAX_REQUESTS) return { requests: [], error: `Use at most ${MAX_REQUESTS} requests.` };
  const requests = [];
  for (const token of tokens) {
    if (!/^\d+$/.test(token)) return { requests: [], error: `"${token}" is not a whole track number.` };
    const value = Number(token);
    if (value > maxTrack) return { requests: [], error: `Track ${token} is past the last track (${maxTrack}).` };
    requests.push(value);
  }
  return { requests, error: '' };
}
