import { ALGORITHMS, schedule, compareAll } from './core/scheduling.js';
import { PRESETS, MAX_REQUESTS, parseQueue } from './core/queue.js';
import * as playback from './ui/player.js';
import { createPlatter } from './ui/platter.js';
import { drawTrace } from './ui/trace.js';
import { loadSettings, saveSettings } from './utils/storage.js';
import { toCSV, toText } from './utils/report.js';

const $ = (id) => document.getElementById(id);
const defaults = { queue: PRESETS[0].requests.join(', '), head: '53', max: '199', algorithm: 'fcfs', direction: 'up', countReturn: true, speed: '1', rpm: '7200' };
const settings = { ...defaults, ...loadSettings() };
if (!ALGORITHMS.some((a) => a.id === settings.algorithm)) settings.algorithm = 'fcfs';

const platter = createPlatter($('platter'));
const player = playback.createPlayer();
let input = null;   // validated input, or null while the form has an error
let result = null;
let frame = 0;
let drawnIndex = -1;

for (const [value, label] of [['', 'Custom'], ...PRESETS.map((p) => [p.id, p.name])]) {
  $('preset').add(new Option(label, value));
}

for (const a of ALGORITHMS) {
  const button = document.createElement('button');
  button.type = 'button';
  button.role = 'radio';
  button.dataset.id = a.id;
  button.textContent = a.name;
  button.title = a.long;
  button.addEventListener('click', () => { settings.algorithm = a.id; update(); });
  $('algorithms').append(button);
}
// Arrow keys move between radio buttons.
$('algorithms').addEventListener('keydown', (e) => {
  const delta = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!delta) return;
  e.preventDefault();
  e.stopPropagation();
  const i = ALGORITHMS.findIndex((a) => a.id === settings.algorithm);
  settings.algorithm = ALGORITHMS[(i + delta + ALGORITHMS.length) % ALGORITHMS.length].id;
  update();
  $('algorithms').querySelector('[aria-checked=true]').focus();
});

function writeForm() {
  for (const key of ['queue', 'head', 'max', 'speed', 'rpm']) $(key).value = settings[key];
  $('countReturn').checked = settings.countReturn;
  document.querySelector(`[name=direction][value="${settings.direction === 'down' ? 'down' : 'up'}"]`).checked = true;
}

function readInput() {
  const maxTrack = Number(settings.max);
  if (!/^\d+$/.test(settings.max) || maxTrack < 1 || maxTrack > 9999) return { error: 'Highest track must be a whole number from 1 to 9999.' };
  const head = Number(settings.head);
  if (!/^\d+$/.test(settings.head) || head > maxTrack) return { error: `Head position must be a whole number from 0 to ${maxTrack}.` };
  const { requests, error } = parseQueue(settings.queue, maxTrack);
  if (error) return { error };
  return { value: { requests, head, maxTrack, direction: settings.direction, countReturn: settings.countReturn } };
}

/** Recalculate after any setting change and rewind playback. */
function update() {
  stop();
  const { value, error } = readInput();
  input = value ?? null;
  $('error').textContent = error ?? '';
  saveSettings(settings);

  const algorithm = ALGORITHMS.find((a) => a.id === settings.algorithm);
  for (const b of $('algorithms').children) {
    const on = b.dataset.id === algorithm.id;
    b.setAttribute('aria-checked', on);
    b.tabIndex = on ? 0 : -1;
  }
  $('direction').disabled = !algorithm.usesDirection;
  $('explain').textContent = `${algorithm.long}. ${algorithm.how} ${algorithm.tradeoff}${algorithm.usesDirection ? '' : ' Direction has no effect.'}`;

  result = input ? schedule(algorithm.id, input) : null;
  playback.load(player, result?.moves ?? []);
  for (const id of ['play', 'back', 'step', 'reset', 'copy', 'export']) $(id).disabled = !input;
  $('copied').textContent = '';
  renderTable();
  drawnIndex = -1;
  render();
}

function renderTable() {
  const rows = input ? compareAll(input) : [];
  const worst = Math.max(1, ...rows.map((r) => r.result.total));
  const best = Math.min(...rows.map((r) => r.result.total));
  $('table').replaceChildren(...rows.map((r) => {
    const tr = document.createElement('tr');
    tr.classList.toggle('active', r.id === settings.algorithm);
    const pick = document.createElement('button');
    pick.type = 'button';
    pick.textContent = r.name;
    pick.title = `Replay with ${r.long}`;
    pick.addEventListener('click', () => {
      settings.algorithm = r.id;
      update();
      $('play').focus();
    });
    const bar = document.createElement('span');
    bar.className = 'bar';
    bar.style.width = `${(r.result.total / worst) * 100}%`;
    for (const content of [pick, `${r.result.total}${r.result.total === best ? ' ★' : ''}`, r.result.average.toFixed(1), bar]) {
      const td = document.createElement('td');
      td.append(content);
      tr.append(td);
    }
    return tr;
  }));
}

function render() {
  const max = input?.maxTrack ?? 199;
  const start = input?.head ?? 0;
  const position = playback.headPosition(player, start);
  const served = playback.servicedCount(player, settings.algorithm);
  platter.setHead(position, max);
  $('r-head').textContent = input ? Math.round(position) : '–';
  $('r-moved').textContent = input ? playback.movedSoFar(player) : '–';
  $('r-done').textContent = `${served} / ${result?.order.length ?? 0}`;
  const move = player.moves[player.index];
  let status = 'READY';
  if (!input) status = 'ERROR';
  else if (playback.finished(player)) status = 'DONE';
  else if (player.playing) status = move.kind === 'return' ? 'RETURN' : 'SEEK';
  else if (player.index || player.progress) status = 'PAUSED';
  $('r-status').textContent = status;
  $('play').textContent = player.playing ? 'Pause' : input && playback.finished(player) ? 'Replay' : 'Play';

  // The rest only changes when a move completes.
  if (drawnIndex === player.index) return;
  drawnIndex = player.index;
  $('back').disabled = !input || (player.index === 0 && !player.progress);
  $('step').disabled = !input || playback.finished(player);
  platter.setRequests(input?.requests ?? [], result?.order.slice(0, served) ?? [], max);
  drawTrace($('trace'), player.moves, start, max, player.index);
  $('order').replaceChildren(...(result?.order ?? []).map((track, i) => {
    const li = document.createElement('li');
    li.textContent = track;
    if (i < served) li.className = 'done';
    else if (i === served) li.className = 'next';
    return li;
  }));
  if (input && player.index) {
    const last = player.moves[player.index - 1];
    $('announce').textContent = `Move ${player.index} of ${player.moves.length}: track ${last.from} to ${last.to}.`;
  } else $('announce').textContent = '';
}

function stop() {
  cancelAnimationFrame(frame);
  player.playing = false;
}

function togglePlay() {
  if (!input) return;
  if (player.playing) { stop(); render(); return; }
  if (playback.finished(player)) { playback.load(player, result.moves); drawnIndex = -1; }
  player.playing = true;
  let last = performance.now();
  const loop = (now) => {
    playback.tick(player, Math.min(100, Math.max(0, now - last)), input.maxTrack, Number(settings.speed));
    last = now;
    render();
    $('back').disabled = player.index === 0 && !player.progress;
    if (player.playing) frame = requestAnimationFrame(loop);
  };
  render();
  frame = requestAnimationFrame(loop);
}

function stepBy(delta) {
  if (!input) return;
  stop();
  playback.step(player, delta);
  drawnIndex = -1;
  render();
}

function reset() {
  if (!input) return;
  stop();
  playback.load(player, result.moves);
  drawnIndex = -1;
  render();
}

$('play').addEventListener('click', togglePlay);
$('step').addEventListener('click', () => stepBy(1));
$('back').addEventListener('click', () => stepBy(-1));
$('reset').addEventListener('click', reset);
$('speed').addEventListener('input', (e) => { settings.speed = e.target.value; saveSettings(settings); });

for (const key of ['queue', 'head', 'max']) {
  $(key).addEventListener('input', (e) => { settings[key] = e.target.value.trim(); $('preset').value = ''; update(); });
}
$('countReturn').addEventListener('change', (e) => { settings.countReturn = e.target.checked; update(); });
$('direction').addEventListener('change', (e) => { settings.direction = e.target.value; update(); });

$('preset').addEventListener('change', (e) => {
  const preset = PRESETS.find((p) => p.id === e.target.value);
  if (!preset) return;
  Object.assign(settings, { queue: preset.requests.join(', '), head: String(preset.head), max: '199' });
  writeForm();
  update();
});

$('random').addEventListener('click', () => {
  const n = Number(settings.max);
  const max = Number.isInteger(n) && n >= 1 && n <= 9999 ? n : 199;
  const pick = () => Math.floor(Math.random() * (max + 1));
  settings.max = String(max);
  settings.head = String(pick());
  settings.queue = Array.from({ length: Math.min(10, MAX_REQUESTS) }, pick).join(', ');
  $('preset').value = '';
  writeForm();
  update();
});

$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(toText(compareAll(input), input));
    $('copied').textContent = 'Copied.';
  } catch {
    $('copied').textContent = 'Copy was blocked. Use Download CSV instead.';
  }
});

$('export').addEventListener('click', () => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([toCSV(compareAll(input))], { type: 'text/csv' }));
  link.download = 'disk-station-comparison.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});

const latency = () => { $('latency').textContent = (60000 / Number($('rpm').value) / 2).toFixed(2); };
$('rpm').addEventListener('change', (e) => { settings.rpm = e.target.value; saveSettings(settings); latency(); });

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, textarea, select')) return;
  if (e.key === ' ' && !e.target.closest('button, summary')) { e.preventDefault(); togglePlay(); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); stepBy(1); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); stepBy(-1); }
  else if (e.key.toLowerCase() === 'r') reset();
});

// Redraw the chart when its width changes.
window.addEventListener('resize', () => { drawnIndex = -1; render(); });

const matching = PRESETS.find((p) => p.requests.join(', ') === settings.queue && String(p.head) === settings.head && settings.max === '199');
$('preset').value = matching?.id ?? '';

writeForm();
latency();
update();
