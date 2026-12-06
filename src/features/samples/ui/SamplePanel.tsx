import { FlaskConical, RefreshCw, ShieldCheck, ShieldAlert } from 'lucide-react';
import type { Dive } from '../../../shared/document';
import { location } from '../../../shared/format';
import { bottleCount } from '../model/bottles';

export function SamplePanel({ dive, sample, onInspect }: {
  dive: Dive; sample: () => void;
  onInspect: (kind: 'sample' | 'backwash', id: number) => void;
}) {
  const pending = dive.samples.filter(s => s.status === 'pending').length;
  const lastFlush = dive.backwashes.at(-1);
  return <section className="panel bottles">
    <header className="panel-head"><div><FlaskConical size={17} /><h2>样本采集与反冲回流</h2></div><span className="instrument">{dive.samples.length} / {bottleCount} 已封存{pending > 0 ? ` · ${pending} 待确认` : ''}</span></header>
    <div className="panel-body">
      <div className="bottle-grid">{Array.from({ length: bottleCount }, (_, i) => {
        const item = dive.samples[i];
        return <div className={item ? `sealed ${item.status}` : ''} key={i}>
          {item
            ? <button className="bottle-open" onClick={() => onInspect('sample', item.id)}>
              <span>S0{item.id}<em className="tag">{item.status === 'confirmed' ? '已确认' : '待确认'}</em></span>
              <strong>{item.verdict}</strong>
              <small>{item.observed.temperature.toFixed(1)} °C · {item.observed.chemical.toFixed(2)} a.u.</small>
              <small className="why">{item.reason}</small>
              <small>{location(item.position.x, item.position.y)}</small>
            </button>
            : <><span>S0{i + 1}</span><strong>空瓶</strong><small>等待采样</small></>}
        </div>;
      })}</div>
      {lastFlush && <button className={`flush-note ${lastFlush.verdict === 'real' ? 'ok' : 'warn'}`} onClick={() => onInspect('backwash', lastFlush.id)}>
        {lastFlush.verdict === 'real' ? <ShieldCheck size={14} /> : <ShieldAlert size={14} />}
        <div>
          <strong>反冲 #{lastFlush.id} · 判别力 {Math.round(lastFlush.power * 100)}% · 点开过程</strong>
          <small>{lastFlush.detail}</small>
          <small>回流 {lastFlush.refill.toFixed(2)} a.u. · 清海 {lastFlush.purge.toFixed(2)} a.u. · 比值 {lastFlush.ratio.toFixed(1)}</small>
        </div>
      </button>}
      {!lastFlush && <p className="hint"><RefreshCw size={13} /> 峰顶反冲后回流读数会把真实窄羽流与残液峰分开；在别处反冲只能洗探头。待确认样本不改善返航证据。</p>}
      <button className="action full" onClick={sample} disabled={dive.outcome !== 'active' || dive.samples.length >= bottleCount || dive.vehicle.charge <= 2}>封存当前位置样本 <span>−2% 电量</span></button>
    </div>
  </section>;
}
