import { clamp } from '../../../shared/geometry';
import type { BackwashStep, Water } from '../../../shared/document';

/**
 * 探头内腔模型：
 * 每次吸入新水只置换掉一部分旧水，保留比例 r 受当地流速与温度影响：
 *   r = base − flowGain·(流速−4.2) + heatGain·(温度−2.4)
 * 冷、静的水保留更多旧水（更容易拖出假峰）；热、急的水冲洗更快。
 * 标定后锚点静水处 r≈0.53、窄羽流中心 r≈0.58。
 */
export type Chamber = { temperature: number; chemical: number; sampled: { x: number; y: number } };
export const cleanWater = { temperature: 2.4, chemical: .1 };

export function retentionOf(water: Water) {
  const speed = Math.hypot(water.flow.x, water.flow.y);
  return clamp(.55 - .010 * (speed - 4.2) + .004 * (water.temperature - 2.4), .20, .82);
}

/** 腔内旧水与当地水混合后的读数。 */
export function observe(chamber: Chamber, water: Water) {
  const retention = retentionOf(water);
  const observed = {
    temperature: retention * chamber.temperature + (1 - retention) * water.temperature,
    chemical: retention * chamber.chemical + (1 - retention) * water.chemical,
  };
  return { observed, retention };
}

/** 真实浓度反演：扣掉腔内旧水贡献，得到“清探头等效”读数。 */
export function unmix(chamber: Chamber, water: Water, observed: { temperature: number; chemical: number }) {
  const retention = retentionOf(water);
  return {
    temperature: (observed.temperature - retention * chamber.temperature) / (1 - retention),
    chemical: (observed.chemical - retention * chamber.chemical) / (1 - retention),
  };
}

/**
 * 清海水反冲：
 * 两次清海置换 → 再用当地水回流两次，保留回流读数。
 * 返回 purge（第二次清海后浓度）与 refill（第二次回流读数）。
 */
export function backwash(chamber: Chamber, ambient: Water, position: { x: number; y: number }) {
  let working: Chamber = { ...chamber, sampled: position };
  const steps: BackwashStep[] = [];
  for (let i = 1; i <= 2; i++) {
    working = {
      temperature: .42 * working.temperature + .58 * cleanWater.temperature,
      chemical: .42 * working.chemical + .58 * cleanWater.chemical,
      sampled: position,
    };
    steps.push({
      label: `清海置换 ${i}/2`, temperature: working.temperature, chemical: working.chemical,
      carry: working.chemical, note: '以清海水置换腔内旧水',
    });
  }
  const purge = working.chemical;
  for (let i = 1; i <= 2; i++) {
    // 清海后回流：读数直接取自已洗过的腔体与当地水的混合，不带旧读数残余。
    const { observed, retention } = observe(working, ambient);
    working = { ...observed, sampled: position };
    steps.push({
      label: `当地回流 ${i}/2`, temperature: observed.temperature, chemical: observed.chemical,
      carry: retention * working.chemical,
      note: `保留 ${(retention * 100).toFixed(0)}% · 回流读取当地水`,
    });
    if (i === 2) {
      return { steps, purge, refill: observed.chemical, chamber: working };
    }
  }
  return { steps, purge, refill: working.chemical, chamber: working };
}
