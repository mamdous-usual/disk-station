// Pure disk-scheduling functions. No DOM, no timing, no randomness.
//
// Cost model: moving the head from track a to track b costs |a - b| "tracks".
//
// Conventions (also documented in the README):
//  - Duplicate requests are each serviced; repeats cost 0.
//  - A request at the head position belongs to the first sweep.
//  - SSTF breaks ties in favour of the chosen direction.
//  - SCAN / C-SCAN travel to the disk edge only if requests remain afterwards.

export const ALGORITHMS = Object.freeze([
  { id: 'fcfs', name: 'FCFS', long: 'First Come, First Served', usesDirection: false, circular: false,
    how: 'Services requests in the exact order they arrived.',
    tradeoff: 'Fair and simple, but the head can swing across the whole disk again and again.' },
  { id: 'sstf', name: 'SSTF', long: 'Shortest Seek Time First', usesDirection: true, circular: false,
    how: 'Always moves to the nearest pending request. Direction only settles ties.',
    tradeoff: 'Usually much less movement than FCFS, but distant requests can starve if nearer ones keep arriving.' },
  { id: 'scan', name: 'SCAN', long: 'SCAN (elevator)', usesDirection: true, circular: false,
    how: 'Sweeps one way to the disk edge, then reverses and services the rest.',
    tradeoff: 'No starvation, but it travels to the edge even when no request is there.' },
  { id: 'cscan', name: 'C-SCAN', long: 'Circular SCAN', usesDirection: true, circular: true,
    how: 'Sweeps to the edge, returns to the opposite edge without servicing, then sweeps the same way again.',
    tradeoff: 'More even waiting times, paid for with a long return seek.' },
  { id: 'look', name: 'LOOK', long: 'LOOK', usesDirection: true, circular: false,
    how: 'Like SCAN, but reverses at the last request instead of the disk edge.',
    tradeoff: 'Avoids the wasted edge travel while keeping the elevator behaviour.' },
  { id: 'clook', name: 'C-LOOK', long: 'Circular LOOK', usesDirection: true, circular: true,
    how: 'Like C-SCAN, but returns only as far as the furthest pending request.',
    tradeoff: 'Even waiting times with a shorter return seek than C-SCAN.' },
]);

export function validateInput({ requests, head, maxTrack, direction }) {
  const inRange = (n) => Number.isInteger(n) && n >= 0 && n <= maxTrack;
  if (!Number.isInteger(maxTrack) || maxTrack < 1) throw new RangeError('Highest track must be a positive whole number.');
  if (!inRange(head)) throw new RangeError(`Head position must be a whole number from 0 to ${maxTrack}.`);
  if (!Array.isArray(requests)) throw new TypeError('Requests must be a list.');
  const bad = requests.find((r) => !inRange(r));
  if (bad !== undefined) throw new RangeError(`Request ${bad} is outside 0 to ${maxTrack}.`);
  if (direction !== 'up' && direction !== 'down') throw new RangeError('Direction must be "up" or "down".');
}

/**
 * @returns {{order:number[], moves:{from:number,to:number,distance:number,cost:number,kind:'service'|'edge'|'return'}[], total:number, average:number}}
 * "up" means toward higher track numbers.
 */
export function schedule(algorithm, { requests, head, maxTrack = 199, direction = 'up', countReturn = true }) {
  validateInput({ requests, head, maxTrack, direction });

  const moves = [];
  const order = [];
  let position = head;

  const move = (to, kind) => {
    const distance = Math.abs(to - position);
    const cost = kind === 'return' && !countReturn ? 0 : distance;
    moves.push({ from: position, to, distance, cost, kind });
    position = to;
  };
  const service = (track) => { move(track, 'service'); order.push(track); };

  const up = direction === 'up';
  const ascending = [...requests].sort((a, b) => a - b);
  const sweep = up ? ascending : [...ascending].reverse();
  const ahead = sweep.filter((t) => (up ? t >= head : t <= head));
  const behind = sweep.filter((t) => (up ? t < head : t > head));
  const farEdge = up ? maxTrack : 0;
  const nearEdge = up ? 0 : maxTrack;

  switch (algorithm) {
    case 'fcfs':
      requests.forEach(service);
      break;

    case 'sstf': {
      const pending = [...requests];
      while (pending.length) {
        let best = 0;
        for (let i = 1; i < pending.length; i += 1) {
          const gap = Math.abs(pending[i] - position) - Math.abs(pending[best] - position);
          const preferred = up ? pending[i] > pending[best] : pending[i] < pending[best];
          if (gap < 0 || (gap === 0 && preferred)) best = i;
        }
        service(pending.splice(best, 1)[0]);
      }
      break;
    }

    case 'scan':
    case 'look': {
      ahead.forEach(service);
      if (behind.length) {
        if (algorithm === 'scan' && position !== farEdge) move(farEdge, 'edge');
        [...behind].reverse().forEach(service);
      }
      break;
    }

    case 'cscan':
    case 'clook': {
      ahead.forEach(service);
      if (behind.length) {
        if (algorithm === 'cscan') {
          if (position !== farEdge) move(farEdge, 'edge');
          move(nearEdge, 'return');
          behind.forEach(service);
        } else {
          // The jump to the first pending request is the return seek; it also services it.
          const [first, ...rest] = behind;
          move(first, 'return');
          order.push(first);
          rest.forEach(service);
        }
      }
      break;
    }

    default:
      throw new RangeError(`Unknown algorithm: ${algorithm}`);
  }

  const total = moves.reduce((sum, m) => sum + m.cost, 0);
  return { order, moves, total, average: requests.length ? total / requests.length : 0 };
}

export function compareAll(input) {
  return ALGORITHMS.map((a) => ({ ...a, result: schedule(a.id, input) }));
}
