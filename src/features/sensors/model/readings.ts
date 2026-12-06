import type { Chamber, Reading } from '../../../shared/document';
import type { Point } from '../../../shared/geometry';
import { observe } from '../../probe';
import { measure } from '../lib/measure';

export const scanCost = (channel: 'thermal' | 'chemical') => channel === 'thermal' ? 2 : 3;

/** 传感器采样：读数 = 腔体旧水与当前水体按保留比例混合。 */
export function newReading(position: Point, time: number, channel: 'thermal' | 'chemical', chamber: Chamber): Reading {
  const { water, range } = measure(position, time, channel);
  const { observed, retention } = observe(chamber, water);
  return {
    position, time, channel, range, source: 'scan', observed,
    carry: { temperature: retention * chamber.temperature, chemical: retention * chamber.chemical },
    retention,
  };
}
