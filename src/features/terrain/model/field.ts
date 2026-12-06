import { clamp, distance, type Point } from '../../../shared/geometry';
import type { Water } from '../../../shared/document';

const vents = [{ x: 700, y: 229, flux: 1 }, { x: 621, y: 406, flux: 0.47 }];
/** 一处尚未确认的窄羽流：很窄、很淡，只有贴线飞过才能撞到。 */
const seep = { x: 330, y: 470, sig: 9, chem: 6.2, temp: 8, flux: 1 };
export const rock = [
  { x: 430, y: 266, rx: 94, ry: 115 },
  { x: 790, y: 430, rx: 95, ry: 53 },
];

export function seabed(p: Point) {
  const { x, y } = p;
  return 1370 + 0.35 * x + 0.16 * y + 29 * Math.sin(x * .011 + y * .007)
    + 18 * Math.sin(y * .017 - x * .003) + 12 * Math.cos(x * .027 + y * .018);
}
export function blocked(p: Point) {
  return rock.some(r => ((p.x-r.x)/r.rx)**2 + ((p.y-r.y)/r.ry)**2 < 1);
}
export function waterAt(p: Point, time: number): Water {
  const flow = { x: -4.4 + 1.6 * Math.sin(p.y * .014 + time * .09), y: 2.4 * Math.cos(p.x * .008 - time * .12) };
  let temperature = 2.4, chemical = .1, cloud = 0, wear = 0;
  for (const vent of vents) {
    const range = distance(p, vent);
    const core = Math.exp(-((range / 60)**2));
    const plume = Math.exp(-(((p.x-vent.x+69)/121)**2 + ((p.y-vent.y+flow.y*9)/47)**2));
    temperature += vent.flux * (35 * core + 8 * plume);
    chemical += vent.flux * (4 * core + 6 * plume);
    cloud += vent.flux * (.3 * core + .52 * plume);
    wear += vent.flux * Math.max(0, 1 - range/74)**1.15;
  }
  const near = distance(p, seep), shape = Math.exp(-.5 * (near/seep.sig)**2);
  temperature += seep.temp * shape;
  chemical += seep.chem * shape;
  cloud += .2 * shape;
  return { temperature, chemical, turbidity: clamp(.2 + cloud + .07 * Math.sin(p.y*.017 + time*.12), .08, .94), wear, flow };
}
export function visibility(water: Water) { return 190 - 158 * water.turbidity; }

/** 窄羽流中心；反冲位置判别与空间支持度都以它为基准。 */
export const narrowSeep: Point = { x: seep.x, y: seep.y };
export const seepRadius = seep.sig;
