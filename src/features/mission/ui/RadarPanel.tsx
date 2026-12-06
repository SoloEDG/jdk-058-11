import { Radar, ShieldCheck, ShieldAlert } from 'lucide-react';
import type { Dive } from '../../../shared/document';
import { segments, snapshot } from '../model/pairing';

/** 雷达区段：把每条化学扫描段的可支持度、是否仍可疑画出来。 */
export function RadarPanel({ dive }: { dive: Dive }) {
  const segs = segments(dive);
  const snap = snapshot(dive);
  const pair = dive.route?.pair ?? snap.pair;
  const supported = segs.filter(s => s.support >= .5).length;
  return <section className="panel radar">
    <header className="panel-head"><div><Radar size={17} /><h2>可支持的空间区段</h2></div>
      <span className="instrument">{supported} / {segs.length} 可支持</span></header>
    <div className="panel-body">
      {segs.length === 0
        ? <p className="empty">先做化学扫描，雷达会把每条测段标成可支持或待定。</p>
        : <ul className="segment-list">{segs.map(seg => <li key={seg.id} className={seg.unresolved ? 'unresolved' : 'supported'}>
          <div className="seg-head">
            <span className="seg-name">{seg.label} · {seg.kind === 'residue' ? '残液' : seg.kind === 'near' ? '近场' : '背景'}</span>
            {seg.unresolved ? <ShieldAlert size={14} className="warn-ico" /> : <ShieldCheck size={14} className="ok-ico" />}
            <strong>{Math.round(seg.support * 100)}%</strong>
          </div>
          <small>{seg.detail}</small>
          <small className="seg-reason">{seg.reason}</small>
          <div className="seg-bar"><i style={{ width: `${seg.support * 100}%` }} /></div>
        </li>)}</ul>}
      <div className={`pair-status ${pair.separated ? 'ok' : 'pending'}`}>
        <strong>{pair.separated ? '峰对已分离' : pair.equal ? '峰对未分离 · 影响返航判断' : '峰对尚未形成'}</strong>
        <small>{pair.note}</small>
        {pair.equal && !pair.separated && <small className="warn-text">返航证据被压到 ≤42%，线路仍可能把残液当热区绕行。</small>}
      </div>
    </div>
  </section>;
}
