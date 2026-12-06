import type { Chamber, Water } from '../../../shared/document';

/** 一次反冲消耗电量。 */
export const flushCost = 4;

/**
 * 反冲判别：
 *  只有同时满足“落在峰顶附近 + 回流绝对值够高 + 回流/清海比值够大”才算可分辨。
 *  峰外即便出现高读数（例如切到另一处羽流），也不能证明原先那个峰顶是真实窄羽流。
 */
export function flushVerdict(purge: number, refill: number, onPeak: boolean) {
  const ratio = purge > .01 ? refill / purge : 0;
  const verdict: 'real' | 'residual' | 'inconclusive' =
    onPeak && refill >= 2.8 && ratio >= 3.2 ? 'real' : 'residual';
  return { ratio, verdict };
}

export type { Chamber, Water };
