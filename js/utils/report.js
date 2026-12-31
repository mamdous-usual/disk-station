// Text and CSV versions of a comparison.
export function toCSV(rows) {
  const lines = rows.map((r) => [r.name, r.result.total, r.result.average.toFixed(2), r.result.order.join(' ')].join(','));
  return ['algorithm,total_tracks,average_per_request,service_order', ...lines].join('\n');
}

export function toText(rows, { requests, head, maxTrack, direction, countReturn }) {
  return [
    `Disk Station: head ${head}, tracks 0-${maxTrack}, direction ${direction}, return seek ${countReturn ? 'counted' : 'not counted'}`,
    `Queue: ${requests.join(', ')}`,
    ...rows.map((r) => `${r.name}: ${r.result.total} tracks (${r.result.average.toFixed(2)} per request) | ${r.result.order.join(' ')}`),
  ].join('\n');
}
