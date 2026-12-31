// Seek-path chart: track across, one row per move down.
import { el } from './platter.js';

const PAD = 24;
const ROW = 22;

export function drawTrace(svg, moves, head, maxTrack, completed) {
  // Draw at the real pixel width so labels stay readable on small screens.
  const WIDTH = Math.max(240, svg.clientWidth || 600);
  const height = PAD * 2 + Math.max(1, moves.length) * ROW;
  svg.setAttribute('viewBox', `0 0 ${WIDTH} ${height}`);
  svg.setAttribute('aria-label', `Head path: ${[head, ...moves.map((m) => m.to)].join(', ')}`);
  svg.replaceChildren();
  const x = (t) => PAD + (t / maxTrack) * (WIDTH - PAD * 2);
  const y = (i) => PAD + i * ROW;

  for (let i = 0; i <= 4; i += 1) {
    const t = Math.round((maxTrack * i) / 4);
    el('line', { x1: x(t), x2: x(t), y1: PAD - 6, y2: height - PAD, stroke: '#33403a' }, svg);
    el('text', { x: x(t), y: 12, 'text-anchor': 'middle' }, svg).textContent = t;
  }
  moves.forEach((m, i) => {
    el('line', { x1: x(m.from), y1: y(i), x2: x(m.to), y2: y(i + 1), stroke: i < completed ? '#7ddc9a' : '#6d7a73', 'stroke-width': 2, 'stroke-dasharray': m.kind === 'service' ? 'none' : '6 5' }, svg);
  });
  [head, ...moves.map((m) => m.to)].forEach((t, i) => {
    el('circle', { cx: x(t), cy: y(i), r: 4, fill: i === completed ? '#ffb547' : i < completed ? '#7ddc9a' : '#9aa89f' }, svg);
    el('text', { x: x(t) + (t > maxTrack * 0.9 ? -8 : 8), y: y(i) + 4, 'text-anchor': t > maxTrack * 0.9 ? 'end' : 'start' }, svg).textContent = t;
  });
}
