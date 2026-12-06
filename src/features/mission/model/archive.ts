import type { Point } from '../../../shared/geometry';
import type { Chamber } from '../../../shared/document';

/**
 * 前一条航线的残液档案。
 * 上一条测线在开阔水域自东向西走线，收线时停在 (372,150)；
 * 探头里留下约 4.10 a.u. 的旧水。本航次在母船锚点第一次扫描时，
 * 这股旧水会被读成一段与窄羽流主峰同高的假峰。
 */
export const wakePeak = 4.10;
export const wakeEnd: Point = { x: 372, y: 150 };
export const wakeLeg: Point[] = [
  { x: 372, y: 150 }, { x: 356, y: 150 }, { x: 344, y: 150 }, { x: 334, y: 150 },
  { x: 324, y: 150 }, { x: 312, y: 150 }, { x: 300, y: 150 }, { x: 286, y: 150 },
];
/** 本航次第一次扫描位置（母船锚点）。 */
export const firstScanPoint: Point = { x: 156, y: 346 };
/** 上一条航线收线时腔体的结束状态：本航次从这里带着残液出发。 */
export const initialChamber: Chamber = { temperature: 8.6, chemical: 7.6, sampled: wakeEnd };

/** 残液沿旧航线自峰顶向外单调衰减。 */
export function wakeShape(p: Point) {
  const along = Math.hypot(p.x - wakeEnd.x, p.y - wakeEnd.y);
  return wakePeak / (1 + along / 55);
}
