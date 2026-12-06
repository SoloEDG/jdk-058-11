import { ClipboardCheck } from 'lucide-react';
import type { Dive } from '../../../shared/document';
import { clock, location } from '../../../shared/format';

export function CheckLog({ dive, onInspect }: { dive: Dive; onInspect: (kind: 'backwash' | 'scan' | 'sample', id: number) => void }) {
  const flushEntries = dive.backwashes.map(b => ({
    time: b.time, kind: '反冲', id: b.id,
    text: `#${b.id} ${location(b.position.x, b.position.y)} · 回流 ${b.refill.toFixed(2)} / 清海 ${b.purge.toFixed(2)} · 判别力 ${Math.round(b.power * 100)}%`,
    tone: b.verdict === 'real' ? 'ok' : 'warn',
  }));
  const evidenceEntries = dive.evidenceLog.map(e => ({ time: e.time, kind: '证据', id: -1, text: e.note, tone: e.confidence >= .6 ? 'ok' : 'warn' }));
  const entries = [...flushEntries, ...evidenceEntries].sort((a, b) => a.time - b.time);
  return <section className="panel check-log">
    <header className="panel-head"><div><ClipboardCheck size={17} /><h2>校核日志</h2></div><span className="instrument">{dive.backwashes.length} 次反冲</span></header>
    <div className="panel-body">
      {entries.length === 0
        ? <p className="empty">峰顶反冲与采样会写在这里，说明返航线路证据为什么改变。</p>
        : <ul className="check-list">{entries.map((entry, i) => <li key={i} className={entry.tone}>
          <time>{clock(entry.time)}</time><span className="kind">{entry.kind}</span>
          {entry.id >= 0
            ? <button className="link" onClick={() => onInspect('backwash', entry.id)}>{entry.text}</button>
            : <span>{entry.text}</span>}
        </li>)}</ul>}
    </div>
  </section>;
}
