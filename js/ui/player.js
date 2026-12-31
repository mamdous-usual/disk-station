// Playback state only. It reads a finished schedule and never changes it.
// `index` is the number of completed moves; `progress` (0..1) is the current one.

export function createPlayer() {
  return { moves: [], index: 0, progress: 0, playing: false };
}

export function load(player, moves) {
  Object.assign(player, { moves, index: 0, progress: 0, playing: false });
}

export const finished = (p) => p.index >= p.moves.length;

/** Longer seeks take longer, within comfortable limits (milliseconds). */
export function duration(move, maxTrack, speed) {
  return (220 + 900 * (move.distance / maxTrack)) / speed;
}

export function tick(p, elapsed, maxTrack, speed) {
  if (!p.playing || finished(p)) return;
  p.progress += elapsed / duration(p.moves[p.index], maxTrack, speed);
  if (p.progress >= 1) {
    p.index += 1;
    p.progress = 0;
  }
  if (finished(p)) p.playing = false;
}

export function step(p, delta) {
  p.playing = false;
  // Stepping back mid-move first returns to the start of that move.
  const from = delta < 0 && p.progress > 0 ? p.index + 1 : p.index;
  p.index = Math.min(p.moves.length, Math.max(0, from + delta));
  p.progress = 0;
}

export function headPosition(p, start) {
  if (!finished(p)) {
    const m = p.moves[p.index];
    const t = p.progress;
    return m.from + (m.to - m.from) * t * t * (3 - 2 * t);
  }
  return p.moves.length ? p.moves[p.moves.length - 1].to : start;
}

export function movedSoFar(p) {
  const done = p.moves.slice(0, p.index).reduce((sum, m) => sum + m.cost, 0);
  return finished(p) ? done : done + Math.round(p.moves[p.index].cost * p.progress);
}

/** A move services a request unless it only repositions the arm. C-LOOK's jump does both. */
export function servicedCount(p, algorithm) {
  return p.moves.slice(0, p.index)
    .filter((m) => m.kind === 'service' || (m.kind === 'return' && algorithm === 'clook')).length;
}
