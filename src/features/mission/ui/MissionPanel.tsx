import { ClipboardList, Download, RotateCcw, Route as RouteIcon, TriangleAlert } from 'lucide-react';
import type { Dive } from '../../../shared/document';
import { clock } from '../../../shared/format';
import { downloadDive } from '../model/events';
import { snapshot } from '../model/pairing';

export function MissionPanel({ dive, route, reset }: { dive: Dive; route: () => void; reset: () => void }) {
  const snap = snapshot(dive);
  const pair = dive.route?.pair ?? snap.pair;
  const evidence = dive.route?.evidence ?? snap.evidence;
  return <section className="panel mission">
    <header className="panel-head"><div><ClipboardList size={17} /><h2>任务日志与返航判断</h2></div><button className="icon" title="下载日志" aria-label="下载任务日志" onClick={() => downloadDive(dive)}><Download size={16} /></button></header>
    <div className="panel-body">
      <div className="mission-actions"><button className="action" disabled={dive.outcome !== 'active'} onClick={route}><RouteIcon size={16} /> 规划返航</button><button className="icon" aria-label="开始新任务" title="开始新任务" onClick={reset}><RotateCcw size={17} /></button></div>
      <div className="pair-card">
        <span className={`pill ${pair.separated ? 'ok' : 'pending'}`}>{pair.separated ? '峰对已分离' : pair.equal ? '峰对同高 · 未分离' : '峰对尚未形成'}</span>
        <strong>{pair.equal || pair.separated ? `残液 ${pair.residue.peak.toFixed(2)} ↔ 近场 ${pair.near ? pair.near.peak.toFixed(2) : '—'} a.u.` : '扫描后形成残液峰 / 近场峰对'}</strong>
        <small>{pair.note}</small>
      </div>
      <p className="return-status" role="status">
        {dive.outcome === 'returned' ? '已安全返回' : dive.outcome === 'lost' ? '任务中止 · 能源或艇体耗尽'
          : dive.route
            ? `${pair.separated ? '已纳入真实窄羽流' : '仍含未分离峰对'} · 置信 ${Math.round(evidence.confidence * 100)}% · 预估 ${Math.ceil(dive.route.estimate)}% 电量${dive.route.estimate > dive.vehicle.charge ? ' · 电量不足' : ''}`
            : `当前证据置信 ${Math.round(evidence.confidence * 100)}% · 封存样本后规划返航。`}
      </p>
      {pair.equal && !pair.separated && <p className="impact"><TriangleAlert size={14} /> 未分离的峰对把返航置信压到 ≤42%，线路仍可能把残液当热区绕行。</p>}
      <ol className="event-list">{dive.events.map((event, index) => <li key={dive.events.length - index}><time>{clock(event.time)}</time><span>{event.text}</span></li>)}</ol>
    </div>
  </section>;
}
