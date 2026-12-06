import { useCallback, useEffect, useState } from 'react';
import { distance, DOCK, type Point } from '../shared/geometry';
import type { Backwash, Channel, Dive } from '../shared/document';
import { event, initialDive, planRoute, snapshot } from '../features/mission';
import { maneuver } from '../features/pilot';
import { bottleCount, collect } from '../features/samples';
import { newReading, scanCost } from '../features/sensors';
import { backwash, flushVerdict, atPeak, flushPower } from '../features/probe';
import { waterAt } from '../features/terrain';
import { blocked } from '../features/terrain';

function advance(dive: Dive, destination: Point, throttle: number, holdCourse = false) {
  const result = maneuver(dive.vehicle, destination, dive.time, throttle, holdCourse);
  if (result.vehicle === dive.vehicle) return dive;
  const position = result.vehicle.position;
  const next = { ...dive, vehicle: result.vehicle, time: result.time, trail: [...dive.trail, position] };
  if (!next.vehicle.charge || !next.vehicle.hull) return event({ ...next, outcome: 'lost' }, 'lost', '潜航任务中止');
  if (distance(position, DOCK) < 24 && dive.trail.some(p => distance(p, DOCK) > 55)) {
    return event({ ...next, outcome: 'returned', route: null }, 'dock', `已返回母船 · 带回 ${next.samples.length} 瓶`);
  }
  if (result.collision) return event(next, 'dive', '航道受阻 · 艇体受损');
  return next;
}

export function useDive() {
  const [dive, setDive] = useState(initialDive);
  const [throttle, setThrottle] = useState(3);
  const [channel, setChannel] = useState<Channel>('chemical');
  const [course, setCourse] = useState<Point[]>([]);
  const active = dive.outcome === 'active';

  useEffect(() => {
    const destination = course[0];
    if (!active || !destination) return;
    const timer = setTimeout(() => {
      const next = advance(dive, destination, throttle, true);
      setDive(next);
      if (next.events[0] !== dive.events[0] || next === dive) setCourse([]);
      else if (distance(next.vehicle.position, destination) < 1.01) setCourse(course.slice(1));
    }, 145);
    return () => clearTimeout(timer);
  }, [active, course, dive, throttle]);

  const move = useCallback((p: Point) => {
    setCourse([]);
    setDive(d => {
      if (d.outcome !== 'active') return d;
      const current = d.vehicle.position;
      return advance(d, { x: current.x + p.x * 100, y: current.y + p.y * 100 }, throttle);
    });
  }, [throttle]);

  function navigate(p: Point) {
    if (active && !blocked(p)) setCourse([p]);
  }

  function scan() {
    setCourse([]);
    setDive(d => {
      const cost = scanCost(channel);
      if (d.outcome !== 'active' || d.vehicle.charge <= cost) return d;
      const reading = newReading(d.vehicle.position, d.time, channel, d.chamber);
      // 读数后腔内旧水与当地水混合，成为下一次的 carryover。
      const chamber = {
        temperature: reading.observed.temperature,
        chemical: reading.observed.chemical,
        sampled: d.vehicle.position,
      };
      const next = { ...d, readings: [...d.readings, reading], chamber, vehicle: { ...d.vehicle, charge: d.vehicle.charge - cost } };
      const share = reading.observed.chemical > 0 ? reading.carry.chemical / reading.observed.chemical : 0;
      const text = `${channel === 'thermal' ? '温度' : '化学'}扫描 · ${reading.observed.temperature.toFixed(1)} °C / ${reading.observed.chemical.toFixed(2)} a.u.`
        + (share > .3 ? ` · 旧水占 ${Math.round(share * 100)}%` : '');
      return event(next, 'scan', text);
    });
  }

  function flush() {
    setCourse([]);
    setDive(d => {
      if (d.outcome !== 'active' || d.vehicle.charge <= 4) return d;
      const ambient = waterAt(d.vehicle.position, d.time);
      const result = backwash(d.chamber, ambient, d.vehicle.position);
      const atCandidate = atPeak(d.vehicle.position);
      const { ratio, verdict } = flushVerdict(result.purge, result.refill, atCandidate);
      const power = flushPower(d.vehicle.position);
      const record: Backwash = {
        id: d.backwashes.length + 1, position: d.vehicle.position, time: d.time,
        steps: result.steps, purge: result.purge, refill: result.refill, ratio, power,
        verdict,
        detail: verdict === 'real'
          ? `峰顶反冲 · 回流 ${result.refill.toFixed(2)} vs 清海 ${result.purge.toFixed(2)}，可确认真实窄羽流`
          : verdict === 'residual'
            ? `峰外反冲 · 回流 ${result.refill.toFixed(2)} vs 清海 ${result.purge.toFixed(2)}，只能洗掉旧水，无法区分峰顶`
            : '反冲结果不明确',
      };
      const before = snapshot(d);
      const after = snapshot({ ...d, backwashes: [...d.backwashes, record] });
      const reading = {
        position: d.vehicle.position, time: d.time, channel: 'chemical' as Channel,
        range: 0, source: 'backwash' as const, observed: { temperature: result.refill, chemical: result.refill },
        carry: { temperature: 0, chemical: 0 }, retention: 0,
      };
      const next = {
        ...d, backwashes: [...d.backwashes, record], readings: [...d.readings, reading],
        chamber: { ...result.chamber }, vehicle: { ...d.vehicle, charge: d.vehicle.charge - 4 },
        evidenceLog: [...d.evidenceLog, {
          time: d.time, confidence: after.evidence.confidence, margin: after.evidence.margin,
          note: `${record.detail} · 返航置信 ${Math.round(before.evidence.confidence * 100)}% → ${Math.round(after.evidence.confidence * 100)}%`,
        }],
      };
      // 已有的返航线路按新证据重算，避免面板仍显示反冲前的旧置信。
      if (d.route) {
        const plan = planRoute(next.vehicle.position, next.samples, throttle, after.pair, after.evidence);
        if (plan) next.route = plan;
      }
      return event(next, 'backwash', record.detail);
    });
  }

  function sample() {
    setCourse([]);
    setDive(d => {
      if (d.outcome !== 'active' || d.samples.length >= bottleCount || d.vehicle.charge <= 2) return d;
      const bottle = collect(d);
      // 采样后返航证据按新样本重算；未做峰顶反冲时证据仍被封顶。
      const snap = snapshot({ ...d, samples: [...d.samples, bottle] });
      const evidenceLog = [...d.evidenceLog, {
        time: d.time, confidence: snap.evidence.confidence, margin: snap.evidence.margin,
        note: `封存 S0${bottle.id}（${bottle.verdict}）：样本${bottle.status === 'confirmed' ? '已确认，计入返航证据' : '待确认，暂不改善返航置信'}`,
      }];
      return event({ ...d, route: null, samples: [...d.samples, bottle], evidenceLog, vehicle: { ...d.vehicle, charge: d.vehicle.charge - 2 } }, 'sample', `S0${bottle.id} 封存 · ${bottle.verdict}`);
    });
  }

  function route() {
    setCourse([]);
    setDive(d => {
      if (d.outcome !== 'active') return d;
      const snap = snapshot(d);
      const plan = planRoute(d.vehicle.position, d.samples, throttle, snap.pair, snap.evidence);
      return event({ ...d, route: plan }, 'route', plan
        ? `${snap.pair.separated ? '返航线路已纳入真实窄羽流' : '返航线路仍含未分离峰对'} · 置信 ${Math.round(snap.evidence.confidence * 100)}%`
        : '此处暂未找到连通路线');
    });
  }

  function follow() {
    if (active && dive.route && distance(dive.vehicle.position, DOCK) > 24) {
      const current = planRoute(dive.vehicle.position, dive.samples, throttle, dive.route.pair, dive.route.evidence);
      if (current) setCourse(current.points.slice(1));
    }
  }
  function reset() {
    setCourse([]); setChannel('chemical'); setDive(initialDive());
  }
  return { dive, throttle, setThrottle, channel, setChannel, navigate, move, scan, flush, sample, route, follow, reset, following: course.length > 0, stop: () => setCourse([]) };
}
