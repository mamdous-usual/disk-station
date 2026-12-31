import test from 'node:test';
import assert from 'node:assert/strict';
import { schedule, ALGORITHMS } from '../js/core/scheduling.js';
import * as pb from '../js/ui/player.js';

const input = { requests: [98, 183, 37, 122, 14, 124, 65, 67], head: 53 };

test('playing to the end matches the algorithm totals', () => {
  for (const { id } of ALGORITHMS) {
    const r = schedule(id, input);
    const p = pb.createPlayer();
    pb.load(p, r.moves);
    p.playing = true;
    for (let i = 0; i < 10000 && p.playing; i += 1) pb.tick(p, 100, 199, 1);
    assert.ok(pb.finished(p));
    assert.equal(pb.movedSoFar(p), r.total);
    assert.equal(pb.servicedCount(p, id), input.requests.length);
    assert.equal(pb.headPosition(p, 53), r.moves.at(-1).to);
  }
});

test('stepping is clamped and step back rewinds a partial move first', () => {
  const p = pb.createPlayer();
  pb.load(p, schedule('fcfs', input).moves);
  pb.step(p, -1);
  assert.equal(p.index, 0);
  pb.step(p, 2);
  p.progress = 0.5;
  pb.step(p, -1);
  assert.deepEqual([p.index, p.progress], [2, 0]);
  pb.step(p, 100);
  assert.equal(p.index, 8);
});
