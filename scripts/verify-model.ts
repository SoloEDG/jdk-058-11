/**
 * 模型不变量回归：
 *  1) 本航次首扫读到与窄羽流主峰同高的残液假峰；
 *  2) 峰顶反冲可分开两峰（回流/清海 ≥ 3.2），峰外反冲不能；
 *  3) 反冲前返航证据被封顶 ≤42%，峰顶反冲后上升且残液段仍不可支持；
 *  4) 待确认样本不改善返航置信。
 * 运行：node scripts/verify-model.ts（需 tsx/esbuild 支持；见 README）
 */
import { initialDive } from '../src/features/mission/model/events';
import { newReading } from '../src/features/sensors/model/readings';
import { waterAt } from '../src/features/terrain/model/field';
import { backwash } from '../src/features/probe/model/chamber';
import { atPeak, flushPower } from '../src/features/probe/model/power';
import { flushVerdict } from '../src/features/probe/model/flush';
import { snapshot } from '../src/features/mission/model/pairing';
import { planRoute } from '../src/features/mission/lib/chartRoute';
import { collect } from '../src/features/samples/model/bottles';
import type { Backwash, Dive } from '../src/shared/document';

const route: { x: number; y: number }[] = [
  { x: 156, y: 346 }, { x: 196, y: 362 }, { x: 226, y: 378 }, { x: 252, y: 396 },
  { x: 274, y: 418 }, { x: 295, y: 440 }, { x: 314, y: 458 }, { x: 326, y: 467 }, { x: 330, y: 470 },
];

function scan(d: Dive, p: { x: number; y: number }, t: number): Dive {
  const reading = newReading(p, t, 'chemical', d.chamber);
  return {
    ...d, vehicle: { ...d.vehicle, position: p, charge: d.vehicle.charge - 3 }, time: t,
    readings: [...d.readings, reading],
    chamber: { temperature: reading.observed.temperature, chemical: reading.observed.chemical, sampled: p },
  };
}

function flushAt(d: Dive, p: { x: number; y: number }, t: number): Dive {
  const b = backwash(d.chamber, waterAt(p, t), p);
  const fv = flushVerdict(b.purge, b.refill, atPeak(p));
  const record: Backwash = {
    id: d.backwashes.length + 1, position: p, time: t, steps: b.steps,
    purge: b.purge, refill: b.refill, ratio: fv.ratio, power: flushPower(p), verdict: fv.verdict, detail: '',
  };
  return { ...d, backwashes: [...d.backwashes, record], chamber: { ...b.chamber }, vehicle: { ...d.vehicle, position: p }, time: t };
}

function check(name: string, ok: boolean, detail: string) {
  if (!ok) { console.error(`✗ ${name}\n  ${detail}`); process.exitCode = 1; }
  else console.log(`✓ ${name} — ${detail}`);
}

let d = initialDive();
let t = 0;
for (const p of route) { t += 6; d = scan(d, p, t); }
const before = snapshot(d);
const first = d.readings[0].observed.chemical;
const peak = d.readings.at(-1)!.observed.chemical;

check('首扫假峰与近场主峰同高', Math.abs(first - peak) <= .55,
  `首扫 ${first.toFixed(2)} a.u. / 近场 ${peak.toFixed(2)} a.u.`);
check('反冲前峰对未分离、证据受封顶', !before.pair.separated && before.evidence.confidence <= .42,
  `置信 ${Math.round(before.evidence.confidence * 100)}% (≤42%)`);
check('反冲前残液段与近场段都不可支持',
  before.segments.every(s => s.unresolved),
  before.segments.map(s => `${s.kind}:${Math.round(s.support * 100)}%`).join(', '));

d = flushAt(d, { x: 330, y: 470 }, t + 8);
const flush = d.backwashes.at(-1)!;
const after = snapshot(d);
check('峰顶反冲可分辨两峰', flush.verdict === 'real' && flush.ratio >= 3.2,
  `回流 ${flush.refill.toFixed(2)} / 清海 ${flush.purge.toFixed(2)} = ${flush.ratio.toFixed(1)}`);
check('反冲后证据置信上升', after.evidence.confidence > before.evidence.confidence,
  `${Math.round(before.evidence.confidence * 100)}% → ${Math.round(after.evidence.confidence * 100)}%`);
check('反冲后残液段仍不可支持，近场段转为可支持',
  after.segments.some(s => s.kind === 'residue' && s.unresolved) && after.segments.some(s => s.kind === 'near' && s.support >= .5),
  after.segments.map(s => `${s.kind}:${Math.round(s.support * 100)}%`).join(', '));

// 峰外反冲对照
let e = initialDive(); t = 0;
for (const p of route) { t += 6; e = scan(e, p, t); }
e = flushAt(e, { x: 200, y: 380 }, t + 8);
const off = e.backwashes.at(-1)!;
check('峰外反冲不能分辨', off.verdict !== 'real' && off.refill < 2.4,
  `峰外回流 ${off.refill.toFixed(2)} a.u.`);

// 待确认样本不改善返航置信
let f = initialDive(); t = 0;
for (const p of route) { t += 6; f = scan(f, p, t); }
const withPending = { ...f, samples: [collect(f)] };
const c0 = snapshot(f).evidence.confidence, c1 = snapshot(withPending).evidence.confidence;
check('待确认样本不改善置信', c1 <= c0 + .001, `${Math.round(c0 * 100)}% → ${Math.round(c1 * 100)}%`);

// 未分离峰对抬高返航预估电量
const planUnsep = planRoute({ x: 330, y: 470 }, [], 3, before.pair, before.evidence);
const planSep = planRoute({ x: 330, y: 470 }, [], 3, after.pair, after.evidence);
check('未分离峰对抬高返航预估', !!planUnsep && !!planSep && planUnsep.estimate > planSep.estimate,
  `未分离 ${planUnsep && Math.round(planUnsep.estimate)}% vs 已分离 ${planSep && Math.round(planSep.estimate)}%`);
