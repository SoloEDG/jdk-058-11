import type { Point } from '../../../shared/geometry';
import { clamp } from '../../../shared/geometry';
import { narrowSeep, seepRadius } from '../../terrain';

/** 峰顶判定：落在窄羽流中心振幅 60% 以内。 */
export function atPeak(position: Point) {
  return Math.hypot(position.x - narrowSeep.x, position.y - narrowSeep.y) <= seepRadius * 1.35;
}

/** 反冲位置辨别力（0–1）：越靠近窄羽流中心，回流与清海的对比越能分开两峰。 */
export function flushPower(position: Point) {
  return clamp(1 - Math.hypot(position.x - narrowSeep.x, position.y - narrowSeep.y) / (seepRadius * 2.4), 0, 1);
}

/** 空间支持度：离窄羽流中心越近，该段读数越可能被干净探头证实。 */
export function supportOf(position: Point) {
  return clamp(1 - Math.hypot(position.x - narrowSeep.x, position.y - narrowSeep.y) / (seepRadius * 2.8), 0, 1);
}
