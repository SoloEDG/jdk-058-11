import type {
  Dive, PeakCandidate, PeakPair, Reading, RouteEvidence, Segment, SegmentKind,
} from '../../../shared/document';
import { clamp, distance } from '../../../shared/geometry';
import { narrowSeep } from '../../terrain';
import { atPeak, supportOf } from '../../probe';
import { wakeEnd, wakePeak } from './archive';

/** 窄羽流中心（与地形模型一致）。 */
export const nearCenter = narrowSeep;

/** 空间支持度复用探头模块的统一定义（用函数包装，避免循环依赖下的初始化顺序问题）。 */
export function spatialSupport(p: { x: number; y: number }) { return supportOf(p); }
export { atPeak };

/** 化学曲线按相位切段：
 *  残液段 = 自首扫起、旧水占比仍 >55% 的连续扫描（沿旧航线缓慢衰竭）；
 *  其后为近场/背景段，再按空间邻接细分。
 *  只用人工扫描，不把反冲回流混进曲线。 */
function buckets(dive: Dive): { row: Reading[]; kind: SegmentKind }[] {
  const scans = dive.readings.filter(r => r.channel === 'chemical' && r.source === 'scan');
  if (!scans.length) return [];
  let split = scans.findIndex(r => r.observed.chemical > 0 && r.carry.chemical / r.observed.chemical <= .55);
  if (split <= 0) split = scans.length;
  const residue = scans.slice(0, split);
  const rest = scans.slice(split);
  const groups: { row: Reading[]; kind: SegmentKind }[] = [];
  if (residue.length) groups.push({ row: residue, kind: 'residue' });
  const rows: Reading[][] = [];
  for (const reading of rest) {
    const row = rows.find(g => g.some(r => distance(r.position, reading.position) < 58));
    if (row) row.push(reading); else rows.push([reading]);
  }
  for (const row of rows) {
    groups.push({ row, kind: row.some(r => atPeak(r.position)) ? 'near' : 'background' });
  }
  return groups;
}

/**
 * 雷达区段：每一段给一个可支持度。
 * 只有“在峰顶反冲、且该段不是旧水主导”才会得到高支持；
 * 未分离的峰对、旧水占比高的段都保持可疑。
 */
export function segments(dive: Dive): Segment[] {
  const peakFlush = dive.backwashes.find(b => b.verdict === 'real' && atPeak(b.position));
  return buckets(dive).map(({ row, kind }, index) => {
    const first = row[0];
    const peak = Math.max(...row.map(r => r.observed.chemical));
    const s = spatialSupport(first.position);
    let support: number;
    if (peakFlush) {
      support = kind === 'near' ? .78
        : kind === 'residue' ? .05
          : clamp(.10 + .20 * s, 0, .40);
    } else {
      support = clamp(.10 + .10 * s - (kind === 'residue' ? .06 : 0), 0, .25);
    }
    const xs = row.map(r => r.position.x);
    return {
      id: `T${index + 1}`,
      label: row.length > 1 ? `测段 ${index + 1}` : `单点 ${index + 1}`,
      detail: `${row.length} 次扫描 · 主峰 ${peak.toFixed(2)} a.u. · 距窄羽流中心 ${Math.round(distance(first.position, narrowSeep))} m`,
      kind, peak, position: first.position,
      points: [{ x: Math.min(...xs), y: first.position.y }, { x: Math.max(...xs), y: first.position.y }],
      support,
      unresolved: !peakFlush || support < .30 || kind === 'residue',
      reason: !peakFlush
        ? '峰对尚未分离，此段只能作弱支持'
        : kind === 'residue'
          ? '该段读数几乎全部来自腔内旧水，不能作为空间支持'
          : kind === 'near'
            ? '峰顶反冲已把两峰分开，此段可支持'
            : '背景段，仅作空间参照，不构成证据',
    };
  });
}


/** 残液峰（本航次首扫）与近场峰（当前曲线最高点）的峰对。
 *  只有至少两次化学扫描、且两峰在空间上分开且同高，才构成“需要区分的峰对”。 */
export function peakPair(dive: Dive): PeakPair {
  const scans = dive.readings.filter(r => r.channel === 'chemical' && r.source === 'scan');
  const peakFlush = dive.backwashes.find(b => b.verdict === 'real' && atPeak(b.position));
  const residue: PeakCandidate = scans[0]
    ? {
      id: 'residue', label: '残液峰（锚点首扫）', position: scans[0].position, time: scans[0].time,
      peak: scans[0].observed.chemical,
      status: scans[0].carry.chemical > scans[0].observed.chemical * .5 ? 'residual' : 'unresolved',
    }
    : {
      id: 'residue', label: '残液峰（档案）', position: wakeEnd, time: 0, peak: wakePeak, status: 'unresolved',
    };
  const highest = scans.reduce<Reading | null>((best, r) => (best && best.observed.chemical >= r.observed.chemical ? best : r), null);
  const near: PeakCandidate | null = highest
    ? {
      id: 'near', label: '近场峰（本航次）', position: highest.position, time: highest.time,
      peak: highest.observed.chemical, status: peakFlush && atPeak(highest.position) ? 'real' : 'unresolved',
    }
    : null;
  const formed = scans.length >= 2 && !!near && distance(near.position, residue.position) > 60;
  const equal = formed && Math.abs(near!.peak - residue.peak) <= .55;
  const power = peakFlush ? clamp((peakFlush.ratio - 1.5) / 3.5, 0, 1) : 0;
  return {
    residue, near, equal,
    separated: !!peakFlush, power, margin: peakFlush ? clamp(.12 + .5 * power, 0, 1) : -.18,
    note: !formed
      ? '尚未形成峰对：继续扫描直到出现与首扫同高的近场峰。'
      : peakFlush
        ? `峰顶反冲完成：回流/清海 = ${peakFlush.ratio.toFixed(1)}，两段同高曲线已分开。`
        : '两段曲线主峰同高，尚未分离；无法证明近场峰不是上一航线留下的残液。',
  };
}

export function snapshot(dive: Dive) {
  const segs = segments(dive);
  const pair = peakPair(dive);
  const supported = segs.filter(s => s.support >= .5).length;
  const unresolved = segs.filter(s => s.unresolved).length;
  const confirmed = dive.samples.filter(s => s.status === 'confirmed').length;
  const pending = dive.samples.filter(s => s.status === 'pending').length;
  const scans = dive.readings.filter(r => r.channel === 'chemical' && r.source === 'scan').length;
  const avg = segs.length ? segs.reduce((sum, s) => sum + s.support, 0) / segs.length : 0;
  const nearSupport = segs.filter(s => s.kind === 'near').reduce((best, s) => Math.max(best, s.support), 0);
  let confidence = scans
    ? clamp(.12 + .50 * avg + .34 * nearSupport + .16 * (confirmed / Math.max(1, confirmed + pending)), 0, 1)
    : 0;
  // 峰对未分离时证据被封顶：返航判断仍可能把残液当热区。
  if (!pair.separated) confidence = Math.min(confidence, .42);
  // 还没形成独立峰对（只有残液峰或只有一次扫描）时，不构成任何返航证据。
  if (!pair.equal && !pair.separated) confidence = Math.min(confidence, .08);
  const margin = pair.separated
    ? clamp(.20 + .55 * pair.power, .2, .9)
    : -.22;
  return { segments: segs, pair, evidence: {
    scans, segments: segs.length, supported, unresolved, confirmed, pending,
    confidence, margin,
    note: pair.separated
      ? '峰对已分离，返航线路可按真实窄羽流计入证据。'
      : '峰对未分离：返航线路证据被 42% 上限约束，仍可能把残液当喷口。',
  } satisfies RouteEvidence };
}
