import { distance, DOCK, WORLD, type Point } from '../../../shared/geometry';
import type { Plan, Sample } from '../../../shared/document';
import type { PeakPair, RouteEvidence } from '../../../shared/document';
import { blocked } from '../../terrain';

const grid = 24;
const radius = 210;

/**
 * 返航线路规划。
 * 除地形外，还会绕开“未分离的峰对”：当残液峰与近场峰同高时，
 * 把样本位置周围当作不确定热区提高代价，返航判断保留这一不确定性，
 * 因此线路可能更长、预估电量也更高——这正是未分离峰对的影响落点。
 */
export function planRoute(start: Point, samples: Sample[], throttle: number, pair?: PeakPair | null, evidence?: RouteEvidence): Plan | null {
  const confident = !!pair?.separated;
  const step = (p: Point, q: Point) => {
    for (let k = 1; k <= 5; k++) if (blocked({ x: p.x + (q.x - p.x) * k / 5, y: p.y + (q.y - p.y) * k / 5 })) return Infinity;
    let risk = 0;
    for (const sample of samples) {
      const spread = Math.max(0, 1 - distance(q, sample.position) / radius);
      const heat = Math.max(0, sample.observed.temperature - 4) / 8;
      // 待确认样本 + 未分离峰对：按不确定热区计，迫使线路绕行。
      const weight = sample.status === 'pending' ? (confident ? 1.1 : 2.6) : 1;
      risk = Math.max(risk, spread * heat * weight);
    }
    // 未分离峰对本身也构成不确定热区：即使没有样本，也要给返航留出安全距离。
    if (!confident && pair?.near) {
      const spread = Math.max(0, 1 - distance(q, pair.near.position) / (radius * 1.6));
      risk = Math.max(risk, spread * .55);
    }
    return distance(p, q) * (1 + risk);
  };
  const columns = Math.floor(WORLD.width / grid), rows = Math.floor(WORLD.height / grid);
  const points = Array.from({ length: columns * rows }, (_, i) => ({ x: (i % columns + .5) * grid, y: (Math.floor(i / columns) + .5) * grid }));
  function anchor(p: Point) {
    let id = -1, best = Infinity;
    for (const [i, q] of points.entries()) {
      const d = distance(p, q);
      if (d < best && d < grid * 2 && Number.isFinite(step(p, q))) { best = d; id = i; }
    }
    return id;
  }
  const begin = anchor(start), end = anchor(DOCK);
  if (begin < 0 || end < 0) return null;
  const values = new Map([[begin, 0]]);
  const open = new Set([begin]);
  const prior = new Map<number, number>();
  while (open.size) {
    let id = -1, best = Infinity;
    for (const key of open) {
      const rank = values.get(key)! + distance(points[key], points[end]);
      if (rank < best) { best = rank; id = key; }
    }
    if (id === end) {
      const path = [DOCK, points[end]];
      let prev = prior.get(end);
      while (prev !== undefined) { path.push(points[prev]); prev = prior.get(prev); }
      const routePoints = [start, ...path.reverse()];
      const length = routePoints.slice(1).reduce((sum, point, i) => sum + distance(routePoints[i], point), 0);
      // 证据置信不足时，返航要预留搜索/复核余量：未分离峰对会抬高预估电量。
      const confidence = evidence?.confidence ?? 0;
      const buffer = 1 + (1 - confidence) * .55;
      const estimate = length / (30 + 15 * throttle - 7) * (1.55 + .55 * throttle) * buffer;
      return {
        points: routePoints, estimate, hasEvidence: samples.length > 0,
        pair: pair ?? null,
        evidence: evidence ?? {
          scans: 0, segments: 0, supported: 0, unresolved: 0, confirmed: 0, pending: 0,
          confidence: 0, margin: 0, note: '未做校核',
        },
      };
    }
    open.delete(id);
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const x = id % columns + dx, y = Math.floor(id / columns) + dy;
      if (x < 0 || x >= columns || y < 0 || y >= rows) continue;
      const key = y * columns + x;
      const value = values.get(id)! + step(points[id], points[key]);
      if (value < (values.get(key) ?? Infinity)) { values.set(key, value); prior.set(key, id); open.add(key); }
    }
  }
  return null;
}
