import type { Dive, Sample } from '../../../shared/document';
import { waterAt, narrowSeep, seepRadius } from '../../terrain';
import { observe } from '../../probe';
import { distance } from '../../../shared/geometry';

export const bottleCount = 4;

/** 峰顶判定（与反冲判别一致）：在窄羽流中心振幅 60% 以内。 */
function onPeak(dive: Dive) {
  return distance(dive.vehicle.position, narrowSeep) <= seepRadius * 1.35;
}

/**
 * 封存当前位置样本。
 * 只有在峰顶做过反冲（verdict='real'）时，样本才确认为真实窄羽流；
 * 否则即便读数很高，也只能封存为“待确认”，因为同高的残液峰还无法排除。
 */
export function collect(dive: Dive): Sample {
  const position = dive.vehicle.position;
  const water = waterAt(position, dive.time);
  const { observed, retention } = observe(dive.chamber, water);
  const carryShare = observed.chemical > 0 ? retention * dive.chamber.chemical / observed.chemical : 0;
  const peakFlush = dive.backwashes.find(b => b.verdict === 'real');
  const confirmed = !!peakFlush && onPeak(dive);
  // 峰顶反冲后腔体已是干净的当地水，样本值不应再被“旧水占比”拖累；
  // 记录的是本次采样前是否还带旧水，未反冲时才用它解释待确认。
  return {
    position, time: dive.time, id: dive.samples.length + 1,
    observed: { temperature: observed.temperature, chemical: observed.chemical },
    carryShare: confirmed ? 0 : carryShare,
    verdict: confirmed ? '真实窄羽流' : '待确认',
    status: confirmed ? 'confirmed' : 'pending',
    reason: confirmed
      ? `峰顶反冲已把两峰分开（回流/清海比 ${peakFlush!.ratio.toFixed(1)}），样本读数可作真实窄羽流。`
      : carryShare > .45
        ? `旧水贡献 ${Math.round(carryShare * 100)}%，可能是残液假峰。`
        : '未在峰顶反冲，无法排除同高的残液峰。',
  };
}
