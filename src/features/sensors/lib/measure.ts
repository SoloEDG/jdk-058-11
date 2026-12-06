import type { Point } from '../../../shared/geometry';
import { visibility, waterAt } from '../../terrain';

export function measure(position: Point, time: number, channel: 'thermal' | 'chemical') {
  const water = waterAt(position, time);
  const range = visibility(water) * (channel === 'thermal' ? .78 : 1);
  const bearing: number[] = [];
  for (let i = 0; i < 8; i++) {
    const θ = i * Math.PI / 4;
    const sample = waterAt({ x: position.x + range * .65 * Math.cos(θ), y: position.y + range * .65 * Math.sin(θ) }, time);
    bearing.push(strength(sample, channel));
  }
  return { water, range, bearing };
}

export function strength(water: { temperature: number; chemical: number }, channel: 'thermal' | 'chemical') {
  const value = channel === 'thermal' ? (water.temperature - 2) / 35 : water.chemical / 8;
  return Math.min(1, Math.max(0, value));
}
