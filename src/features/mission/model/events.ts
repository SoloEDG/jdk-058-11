import type { Dive, Event } from '../../../shared/document';
import { DOCK } from '../../../shared/geometry';
import { initialChamber } from './archive';

export function event(dive: Dive, type: Event['type'], text: string): Dive {
  return { ...dive, events: [{ time: dive.time, type, text, position: dive.vehicle.position }, ...dive.events] };
}
export function initialDive(): Dive {
  return event({
    vehicle: { position: DOCK, charge: 100, hull: 100, heading: -.16, speed: 0 },
    chamber: initialChamber,
    time: 0, readings: [], samples: [], backwashes: [], events: [], trail: [DOCK], route: null,
    evidenceLog: [], outcome: 'active',
  }, 'dive', '潜航器在母船锚点待命 · 探头含上一航线残液');
}
export function downloadDive(dive: Dive) {
  const payload = {
    ...dive,
    log: dive.events.map(e => ({ ...e })),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'tide-mark-mission.json'; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
