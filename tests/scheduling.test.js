import test from 'node:test';
import assert from 'node:assert/strict';
import { ALGORITHMS, schedule, compareAll } from '../js/core/scheduling.js';
import { parseQueue, PRESETS } from '../js/core/queue.js';

const textbook = { requests: [98, 183, 37, 122, 14, 124, 65, 67], head: 53, maxTrack: 199 };
const totals = (direction, extra = {}) =>
  Object.fromEntries(compareAll({ ...textbook, direction, ...extra }).map((a) => [a.id, a.result.total]));

test('textbook totals, sweeping up', () => {
  assert.deepEqual(totals('up'), { fcfs: 640, sstf: 236, scan: 331, cscan: 382, look: 299, clook: 322 });
});

test('textbook totals, sweeping down', () => {
  const t = totals('down');
  assert.equal(t.scan, 236);
  assert.equal(t.look, 208);
  assert.equal(t.cscan, 386);
  assert.equal(t.clook, 326);
});

test('known service orders', () => {
  const order = (id, direction) => schedule(id, { ...textbook, direction }).order;
  assert.deepEqual(order('sstf', 'up'), [65, 67, 37, 14, 98, 122, 124, 183]);
  assert.deepEqual(order('cscan', 'up'), [65, 67, 98, 122, 124, 183, 14, 37]);
  assert.deepEqual(order('look', 'down'), [37, 14, 65, 67, 98, 122, 124, 183]);
});

test('return seek can be excluded from the total', () => {
  const t = totals('up', { countReturn: false });
  assert.equal(t.cscan, 382 - 199);
  assert.equal(t.clook, 322 - 169);
});

test('every algorithm services each request exactly once, including duplicates', () => {
  const input = { requests: [100, 0, 199, 60, 60, 140], head: 100, maxTrack: 199 };
  const sorted = [...input.requests].sort((a, b) => a - b);
  for (const { id } of ALGORITHMS) {
    for (const direction of ['up', 'down']) {
      const { order, moves, total } = schedule(id, { ...input, direction });
      assert.deepEqual([...order].sort((a, b) => a - b), sorted, `${id} ${direction}`);
      assert.equal(total, moves.reduce((s, m) => s + m.cost, 0));
      moves.forEach((m, i) => assert.equal(m.from, i ? moves[i - 1].to : input.head));
      assert.ok(moves.every((m) => m.to >= 0 && m.to <= 199));
    }
  }
});

test('request at the head is free and goes first in sweeping algorithms', () => {
  for (const id of ['sstf', 'scan', 'cscan', 'look', 'clook']) {
    for (const direction of ['up', 'down']) {
      const r = schedule(id, { requests: [10, 50, 90], head: 50, direction });
      assert.equal(r.order[0], 50);
      assert.equal(r.moves[0].cost, 0);
    }
  }
});

test('SSTF tie follows the chosen direction', () => {
  const input = { requests: [40, 60], head: 50 };
  assert.deepEqual(schedule('sstf', { ...input, direction: 'up' }).order, [60, 40]);
  assert.deepEqual(schedule('sstf', { ...input, direction: 'down' }).order, [40, 60]);
});

test('SCAN does not visit the edge when nothing remains', () => {
  for (const id of ['scan', 'cscan']) {
    const r = schedule(id, { requests: [60, 80], head: 50, direction: 'up' });
    assert.equal(r.total, 30);
  }
});

test('nothing ahead: SCAN still hits the edge, LOOK reverses at once', () => {
  const input = { requests: [20], head: 50, direction: 'up' };
  assert.equal(schedule('scan', input).total, 149 + 179);
  assert.equal(schedule('look', input).total, 30);
});

test('head already on the edge adds no extra move', () => {
  const r = schedule('scan', { requests: [10], head: 199, direction: 'up' });
  assert.equal(r.moves.length, 1);
  assert.equal(r.total, 189);
});

test('empty queue and invalid input', () => {
  for (const { id } of ALGORITHMS) assert.equal(schedule(id, { requests: [], head: 5 }).total, 0);
  assert.throws(() => schedule('fcfs', { requests: [200], head: 0 }), RangeError);
  assert.throws(() => schedule('fcfs', { requests: [1], head: -1 }), RangeError);
  assert.throws(() => schedule('fcfs', { requests: [1.5], head: 0 }), RangeError);
  assert.throws(() => schedule('nope', { requests: [1], head: 0 }), RangeError);
});

test('inputs are not mutated', () => {
  const requests = [9, 3, 7];
  compareAll({ requests, head: 5 });
  assert.deepEqual(requests, [9, 3, 7]);
});

test('queue parsing', () => {
  assert.deepEqual(parseQueue('1, 2;3\n4', 199).requests, [1, 2, 3, 4]);
  for (const bad of ['', 'a', '-1', '2.5', '200']) assert.notEqual(parseQueue(bad, 199).error, '');
  for (const p of PRESETS) assert.equal(parseQueue(p.requests.join(' '), 199).error, '');
});
