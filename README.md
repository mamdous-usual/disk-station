# [Disk Station](https://diskstation.vercel.app)
A browser-based simulator for disk head scheduling. Vanilla HTML, CSS and ES modules, no dependencies.

## Features
- FCFS, SSTF, SCAN, C-SCAN, LOOK and C-LOOK
- Platter animation, seek-path chart, service order, live readouts
- Play, pause, step, step back, reset, speed; keys Space, arrows, R
- Side-by-side totals and averages, copy and CSV export
- Presets, random queue, settings saved in your browser

## Model and conventions
- Cost of a move = number of tracks crossed. Track 0 is the outer edge; "up" means toward higher numbers.
- Average = total movement / number of requests.
- Duplicate requests are each serviced; a repeat costs 0.
- A request at the head position is part of the first sweep (FCFS still follows arrival order).
- SSTF ties go to the chosen direction.
- SCAN and C-SCAN go to the disk edge only when requests remain on the other side.
- C-SCAN and C-LOOK return seeks are counted by default. A checkbox excludes them, as some courses do.
- Up to 40 requests; highest track up to 9999.

## Structure
    js/core/    pure scheduling and queue parsing
    js/ui/      playback state, platter, seek-path chart
    js/utils/   settings storage, report formatting
    tests/      node:test suites

## Known limitations
- The queue is fixed when a run starts (no new arrivals, so starvation is described rather than shown).
- Rotation, acceleration, settle and transfer time, multiple surfaces, drive firmware reordering and SSD behaviour are not modelled.
- The rotational latency figure is a separate calculation and does not affect seek totals.
