import { X, ScanLine, RefreshCw, FlaskConical } from 'lucide-react';
import type { Backwash, Dive, Reading, Sample } from '../../../shared/document';
import { clock, location } from '../../../shared/format';
import { flushPower } from '../../probe';

export type Inspect = { kind: 'scan'; id: number } | { kind: 'backwash'; id: number } | { kind: 'sample'; id: number } | null;

export function Inspector({ dive, inspect, close }: { dive: Dive; inspect: Inspect; close: () => void }) {
  if (!inspect) return null;
  const scan = inspect.kind === 'scan' ? scanAt(dive, inspect.id) : null;
  const flush = inspect.kind === 'backwash' ? dive.backwashes.find(b => b.id === inspect.id) : null;
  const flushAt = flush ? flushPower(flush.position) : 0;
  const sample = inspect.kind === 'sample' ? dive.samples.find(s => s.id === inspect.id) : null;
  if (!scan && !flush && !sample) return null;
  return <aside className="inspector" aria-label="记录检视">
    <header>
      <div>
        {scan && <><ScanLine size={16} /><strong>原扫描 #{inspect.kind === 'scan' ? inspect.id : ''}</strong></>}
        {flush && <><RefreshCw size={16} /><strong>反冲过程 #{flush.id}</strong></>}
        {sample && <><FlaskConical size={16} /><strong>样本 S0{sample.id}</strong></>}
      </div>
      <button className="icon" onClick={close} aria-label="关闭检视"><X size={16} /></button>
    </header>
    {scan && <ScanDetail scan={scan} />}
    {flush && <FlushDetail flush={flush} power={flushAt} />}
    {sample && <SampleDetail sample={sample} />}
  </aside>;
}

function ScanDetail({ scan }: { scan: Reading }) {
  const share = scan.observed.chemical > 0 ? scan.carry.chemical / scan.observed.chemical : 0;
  return <div className="inspect-body">
    <p className="inspect-meta">{location(scan.position.x, scan.position.y)} · {clock(scan.time)} · {scan.channel === 'thermal' ? '温度' : '化学'}扫描</p>
    <table>
      <tbody>
        <Row label="探头读数" value={`${scan.observed.temperature.toFixed(2)} °C · ${scan.observed.chemical.toFixed(2)} a.u.`} />
        <Row label="腔内旧水贡献" value={`${scan.carry.temperature.toFixed(2)} °C · ${scan.carry.chemical.toFixed(2)} a.u.`} />
        <Row label="旧水占读数" value={`${Math.round(share * 100)}%`} tone={share > .55 ? 'warn' : share > .3 ? 'mid' : 'ok'} />
        <Row label="保留比例 r" value={scan.retention.toFixed(3)} />
        <Row label="等效净信号" value={`${((scan.observed.chemical - scan.carry.chemical) / Math.max(1e-6, 1 - scan.retention)).toFixed(2)} a.u.`} />
      </tbody>
    </table>
    <p className="inspect-note">旧水占读数越高，这一段越可能是残液拖出来的假峰；只有峰顶反冲后的干净读数才能把它判为真实窄羽流。</p>
  </div>;
}

function FlushDetail({ flush, power }: { flush: Backwash; power: number }) {
  return <div className="inspect-body">
    <p className="inspect-meta">{location(flush.position.x, flush.position.y)} · {clock(flush.time)} · 判别力 {Math.round(power * 100)}%</p>
    <table>
      <thead><tr><th>步骤</th><th>温度</th><th>化学</th><th>旧水贡献</th></tr></thead>
      <tbody>{flush.steps.map((step, i) => <tr key={i}>
        <td>{step.label}</td><td>{step.temperature.toFixed(1)} °C</td><td>{step.chemical.toFixed(2)}</td><td>{step.carry.toFixed(2)}</td>
      </tr>)}</tbody>
    </table>
    <table>
      <tbody>
        <Row label="清海后" value={`${flush.purge.toFixed(2)} a.u.`} />
        <Row label="回流读数" value={`${flush.refill.toFixed(2)} a.u.`} />
        <Row label="回流 / 清海" value={flush.ratio.toFixed(1)} tone={flush.verdict === 'real' ? 'ok' : 'warn'} />
        <Row label="判定" value={flush.verdict === 'real' ? '可分辨 · 真实窄羽流' : flush.verdict === 'residual' ? '不可分辨 · 只能洗探头' : '不明确'} tone={flush.verdict === 'real' ? 'ok' : 'warn'} />
      </tbody>
    </table>
    <p className="inspect-note">同一次反冲，在峰顶会看到回流远高于清海值；离开峰顶，回流接近清海值，无法证明原峰是真实羽流。</p>
  </div>;
}

function SampleDetail({ sample }: { sample: Sample }) {
  return <div className="inspect-body">
    <p className="inspect-meta">{location(sample.position.x, sample.position.y)} · {clock(sample.time)} · S0{sample.id}</p>
    <table>
      <tbody>
        <Row label="封存读数" value={`${sample.observed.temperature.toFixed(2)} °C · ${sample.observed.chemical.toFixed(2)} a.u.`} />
        <Row label="旧水占比" value={`${Math.round(sample.carryShare * 100)}%`} tone={sample.carryShare > .45 ? 'warn' : 'ok'} />
        <Row label="状态" value={sample.status === 'confirmed' ? '已确认' : '待确认'} tone={sample.status === 'confirmed' ? 'ok' : 'warn'} />
      </tbody>
    </table>
    <p className="inspect-note">{sample.reason}</p>
    {sample.status === 'pending' && <p className="inspect-note warn-text">待确认样本不计入返航证据主体：返航线路仍按“可能是残液”保守处理。</p>}
  </div>;
}

function Row({ label, value, tone }: { label: string; value: string; tone?: 'ok' | 'mid' | 'warn' }) {
  return <tr><td>{label}</td><td className={tone ? `v ${tone}` : 'v'}>{value}</td></tr>;
}

function scanAt(dive: Dive, id: number) {
  const scans = dive.readings.filter(r => r.source === 'scan');
  return id >= 0 ? scans[id] : undefined;
}
