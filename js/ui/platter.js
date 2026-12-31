// SVG platter and actuator arm. Track 0 is the outer edge.

const NS = 'http://www.w3.org/2000/svg';
const C = 190;               // platter centre
const OUTER = 170;
const INNER = 62;
const PIVOT = { x: 362, y: 362 };
const ARM = Math.hypot(PIVOT.x - C, PIVOT.y - C) * 0.82;

export function el(name, attrs = {}, parent) {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  parent?.append(node);
  return node;
}

const radius = (track, maxTrack) => OUTER - (track / maxTrack) * (OUTER - INNER);

/** Where the arm's tip (length ARM from the pivot) crosses the circle of radius r. */
function headPoint(r) {
  const d = Math.hypot(PIVOT.x - C, PIVOT.y - C);
  const a = (r * r - ARM * ARM + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, r * r - a * a));
  const ux = (PIVOT.x - C) / d;
  const uy = (PIVOT.y - C) / d;
  return { x: C + a * ux - h * uy, y: C + a * uy + h * ux };
}

export function createPlatter(svg) {
  el('circle', { cx: C, cy: C, r: OUTER + 8, fill: '#4a3426', stroke: '#8a6a4f' }, svg);
  for (let i = 0; i <= 10; i += 1) {
    el('circle', { cx: C, cy: C, r: INNER + (i * (OUTER - INNER)) / 10, fill: 'none', stroke: '#ffffff18' }, svg);
  }
  for (let i = 0; i < 12; i += 1) {
    const a = (i * Math.PI) / 6;
    el('line', { x1: C + INNER * Math.cos(a), y1: C + INNER * Math.sin(a), x2: C + OUTER * Math.cos(a), y2: C + OUTER * Math.sin(a), stroke: '#ffffff22' }, svg);
  }
  el('circle', { cx: C, cy: C, r: INNER - 14, fill: '#8d938f' }, svg);
  el('circle', { cx: C, cy: C, r: 8, fill: '#101412' }, svg);
  const marks = el('g', {}, svg);
  const current = el('circle', { cx: C, cy: C, fill: 'none', stroke: '#ffb547', 'stroke-width': 2 }, svg);
  const arm = el('line', { x1: PIVOT.x, y1: PIVOT.y, stroke: '#cfd4d0', 'stroke-width': 9, 'stroke-linecap': 'round' }, svg);
  el('circle', { cx: PIVOT.x, cy: PIVOT.y, r: 18, fill: '#59625d', stroke: '#cfd4d0' }, svg);
  const head = el('circle', { r: 8, fill: '#ffb547', stroke: '#101412', 'stroke-width': 2 }, svg);

  return {
    setRequests(requests, served, maxTrack) {
      // One ring per track; it turns green once every request for it is served.
      const left = [...requests];
      for (const t of served) left.splice(left.indexOf(t), 1);
      marks.replaceChildren();
      for (const t of new Set(requests)) {
        const waiting = left.includes(t);
        el('circle', { cx: C, cy: C, r: radius(t, maxTrack), fill: 'none', stroke: waiting ? '#e6e2d3' : '#7ddc9a', 'stroke-width': 1.5, 'stroke-dasharray': waiting ? '3 5' : 'none' }, marks);
      }
    },
    setHead(track, maxTrack) {
      const r = radius(track, maxTrack);
      const p = headPoint(r);
      current.setAttribute('r', r);
      arm.setAttribute('x2', p.x);
      arm.setAttribute('y2', p.y);
      head.setAttribute('cx', p.x);
      head.setAttribute('cy', p.y);
    },
  };
}
