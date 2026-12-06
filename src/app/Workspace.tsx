import { useState } from 'react';
import { Anchor, Circle, Waves } from 'lucide-react';
import { Chart } from '../features/terrain';
import { Helm } from '../features/pilot';
import { SensorPanel } from '../features/sensors';
import { SamplePanel } from '../features/samples';
import { MissionPanel, RadarPanel, CheckLog, Inspector, type Inspect } from '../features/mission';
import { flushPower } from '../features/probe';
import { clock } from '../shared/format';
import { useDive } from './useDive';

export function Workspace() {
  const m = useDive();
  const { dive } = m;
  const [inspect, setInspect] = useState<Inspect>(null);
  const power = flushPower(dive.vehicle.position);
  const openInspect = (kind: 'backwash' | 'scan' | 'sample', id: number) => setInspect({ kind, id } as Inspect);
  return <main className="workspace">
    <header className="masthead">
      <div className="mast-id"><div className="brand-mark"><Waves size={26} /></div><div><span>TIDE MARK / SUBSEA EXPLORATION</span><h1>潮痕 <small>海底热泉探测</small></h1></div></div>
      <div className="operation"><span><Circle size={8} fill="currentColor" /> {dive.outcome === 'active' ? '潜航进行中' : dive.outcome === 'returned' ? '完成航次' : '航次中止'}</span><strong>{clock(dive.time)} <small>任务时钟</small></strong></div>
    </header>
    <div className="deck">
      <div className="chart-column">
        <Chart dive={dive} navigate={m.navigate} />
        <div className="chart-notes">
          <span><i className="key key-residue" /> 前航线残液段</span>
          <span><i className="key key-pending" /> 未分离 · 不可支持</span>
          <span><i className="key key-supported" /> 已反冲 · 可支持</span>
        </div>
        <RadarPanel dive={dive} />
      </div>
      <aside className="controls">
        <Helm dive={dive} throttle={m.throttle} setThrottle={m.setThrottle} move={m.move} />
        <SensorPanel dive={dive} channel={m.channel} setChannel={m.setChannel} scan={m.scan} flush={m.flush} power={power} onInspect={() => openInspect('scan', dive.readings.filter(r => r.source === 'scan').length - 1)} />
        <CheckLog dive={dive} onInspect={openInspect} />
      </aside>
      <SamplePanel dive={dive} sample={m.sample} onInspect={openInspect} />
      <MissionPanel dive={dive} route={m.route} reset={m.reset} />
    </div>
    {inspect && <Inspector dive={dive} inspect={inspect} close={() => setInspect(null)} />}
    <footer className="ship"><span><Anchor size={15} /> ROV－07 · 北沟调查航次</span>
      {m.following ? <button onClick={m.stop}>停止航行</button> : dive.route && dive.outcome === 'active' ? <button onClick={m.follow}>沿规划线路返航</button> : null}
      <span>等深线间隔 26 m</span></footer>
  </main>;
}
