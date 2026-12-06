import { Radio, RefreshCw } from 'lucide-react';
import type { Channel, Dive } from '../../../shared/document';
import { measure } from '../lib/measure';
import { scanCost } from '../model/readings';
import { Sweep } from './Sweep';

export function SensorPanel({ dive, channel, setChannel, scan, flush, power, onInspect }: {
  dive: Dive; channel: Channel; setChannel: (v: Channel) => void;
  scan: () => void; flush: () => void; power: number; onInspect: () => void;
}) {
  const last = dive.readings.at(-1);
  const scanCount = dive.readings.filter(r => r.source === 'scan').length;
  const observed = last ? measure(last.position, last.time, last.channel) : null;
  const share = last && last.observed.chemical > 0 ? last.carry.chemical / last.observed.chemical : 0;
  return <section className="panel side-panel"><header className="panel-head"><div><Radio size={17} /><h2>传感器与探头</h2></div><span className="instrument">{scanCount} 次扫描</span></header>
    <div className="panel-body">
      <div className="segmented">
        <button type="button" aria-pressed={channel === 'thermal'} onClick={() => setChannel('thermal')}>温度</button>
        <button type="button" aria-pressed={channel === 'chemical'} onClick={() => setChannel('chemical')}>化学</button>
      </div>
      <div className="sensor-data"><Sweep samples={observed?.bearing ?? []} identified={!!observed} />
        <div><dl>
          <dt>水温</dt><dd>{last ? last.observed.temperature.toFixed(1) + ' °C' : '—'}</dd>
          <dt>溶质信号</dt><dd>{last ? last.observed.chemical.toFixed(2) + ' a.u.' : '—'}</dd>
        </dl>
          <small>{last ? (last.source === 'backwash' ? '回流读数 · 非扫描曲线' : `上次扫描 · ${Math.round(last.range)} m`) : '扫描后显示上次观测'}</small>
          {last && <small className={share > .3 ? 'carry warn' : 'carry'}>腔内旧水 {Math.round(share * 100)}% · 保留 {Math.round(last.retention * 100)}%</small>}
          {scanCount > 0 && <button className="link tight" onClick={onInspect}>查看上次扫描原始读数</button>}
        </div>
      </div>
      <button className="action full" onClick={scan} disabled={dive.outcome !== 'active' || dive.vehicle.charge <= scanCost(channel)}>发射扫描 <span>−{scanCost(channel)}% 电量</span></button>
      <button className="action full flush" onClick={flush} disabled={dive.outcome !== 'active' || dive.vehicle.charge <= 4}>
        <RefreshCw size={14} /> 清海水反冲并保留回流 <span>−4% · 峰顶判别 {(power * 100).toFixed(0)}%</span>
      </button>
    </div>
  </section>;
}
