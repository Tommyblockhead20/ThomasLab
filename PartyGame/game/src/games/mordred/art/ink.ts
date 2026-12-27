// The pen and paints for everything drawn in Minions of Mordred: ink outlines, flat washes, light from the top left. Pictures are strings
// of SVG so the same drawing can be painted into the map, shown on a phone and animated on the TV.

export const INK = '#3a2516';
export const C = {
  stone: '#cfc6b4', stoneD: '#a99f8d', stoneL: '#e6dfd0', wood: '#a8743f', woodD: '#7c5128', woodL: '#c99a5e', thatch: '#d9b25c', thatchD: '#b88a37',
  red: '#b8472f', redD: '#8e3020', blue: '#4b7399', blueD: '#33526f', slate: '#6d7480', slateD: '#4f5560', plaster: '#f1e3c4', plasterD: '#d8c49b',
  leaf: '#6f9148', leafD: '#4c6b32', leafL: '#97b35e', pine: '#3f6a4b', pineD: '#2a4c37', grass: '#9cb368', grassD: '#7a9450', earth: '#c3a06a', earthD: '#9a7a4a',
  water: '#7fb0b8', waterD: '#5a8e9c', waterL: '#b5d6d6', gold: '#e2b13c', goldD: '#b5831f', snow: '#f6f9fb', snowD: '#c9d8e4', bone: '#efe6cf', dark: '#33241c', glow: '#ffd76a', fire: '#f08a2c',
};
const n = (v: number) => Math.round(v * 10) / 10;
/** A path with an ink line round it. */
export const P = (d: string, fill = 'none', w = 2.2, more = '') => `<path d="${d}" fill="${fill}" stroke="${w ? INK : 'none'}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${more}/>`;
/** A line of any colour. */
export const L = (d: string, stroke = INK, w = 2, more = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${more}/>`;
export const E = (x: number, y: number, rx: number, ry: number, fill: string, w = 2.2, more = '') => `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${fill}" stroke="${w ? INK : 'none'}" stroke-width="${w}" ${more}/>`;
export const O = (x: number, y: number, r: number, fill: string, w = 2.2, more = '') => E(x, y, r, r, fill, w, more);
/** The side away from the light. */
export const dim = (d: string, o = 0.2) => `<path d="${d}" fill="#2b1836" opacity="${o}"/>`;
export const lit = (d: string, o = 0.35) => `<path d="${d}" fill="#fff6d8" opacity="${o}"/>`;
export const G = (x: number, y: number, s: number, inner: string, more = '') => `<g transform="translate(${n(x)} ${n(y)}) scale(${s})" ${more}>${inner}</g>`;
/** Something that moves. Drawn over the map rather than into it. `cls` is animated in mordred.css. */
export const live = (cls: string, x: number, y: number, inner: string) => `<g transform="translate(${n(x)} ${n(y)})"><g class="${cls}">${inner}</g></g>`;

export const tuft = (x: number, y: number, s = 1, col: string = C.grassD) => L(`M${n(x - 5 * s)} ${n(y - 7 * s)}Q${n(x - 2 * s)} ${n(y - 4 * s)} ${n(x)} ${n(y)}M${x} ${n(y - 10 * s)}V${y}M${n(x + 6 * s)} ${n(y - 7 * s)}Q${n(x + 2 * s)} ${n(y - 4 * s)} ${x} ${y}`, col, 1.8 * s);

export interface HouseLook { wall?: string; roof?: string; timber?: boolean; door?: boolean; win?: boolean; chimney?: boolean; stone?: boolean; lit?: boolean }
/** A cottage seen from the front corner: gable end `w` wide, `d` deep, walls `h` high. (x, y) is the near left foot. */
export function house(x: number, y: number, w: number, h: number, d: number, o: HouseLook = {}) {
  const { wall = C.plaster, roof = C.thatch, timber = false, door = true, win = true, chimney = false, stone = false, lit: glow = false } = o, k = d * 0.24, a = w * 0.62, t = y - h, pane = glow ? C.glow : '#54636b';
  let s = '';
  if (chimney) s += P(`M${x + w / 2 + d * 0.62} ${t - a - k * 0.3}v-17h11v20z`, C.stoneD);
  s += P(`M${x + w} ${y}L${x + w + d} ${y - k}V${t - k}L${x + w} ${t}z`, wall) + dim(`M${x + w} ${y}L${x + w + d} ${y - k}V${t - k}L${x + w} ${t}z`, 0.24);
  s += P(`M${x} ${y}V${t}L${x + w / 2} ${t - a}L${x + w} ${t}V${y}z`, wall);
  if (timber) s += L(`M${x + 2} ${t}H${x + w - 2}M${x + w * 0.25} ${t}V${t - a * 0.46}M${x + w * 0.75} ${t}V${t - a * 0.46}M${x + w + d * 0.33} ${t - k * 0.33 + 3}V${y - k * 0.33}M${x + w + d * 0.68} ${t - k * 0.68 + 3}V${y - k * 0.68}M${x + w * 0.5} ${t}V${t - a}`, C.woodD, 2.6);
  if (stone) s += L(`M${x + 5} ${y - h * 0.3}h7M${x + w - 13} ${y - h * 0.62}h7M${x + w + d * 0.4} ${y - k * 0.4 - h * 0.35}l8 -2M${x + 8} ${y - h * 0.75}h6`, INK, 1.2, 'opacity=".5"');
  if (door) s += P(`M${x + w * 0.36} ${y}v${-h * 0.62}q${w * 0.14} ${-h * 0.18} ${w * 0.28} 0v${h * 0.62}z`, C.woodD, 1.8);
  if (win) s += P(`M${x + w + d * 0.36} ${y - k * 0.36 - h * 0.34}l${d * 0.26} ${-k * 0.26}v${-h * 0.32}l${-d * 0.26} ${k * 0.26}z`, pane, 1.8) + P(`M${x + w * 0.41} ${t - a * 0.2}h${w * 0.18}v${-a * 0.24}h${-w * 0.18}z`, pane, 1.6);
  const rx = x + w / 2, ry = t - a, face = `M${rx} ${ry - 4}L${rx + d + 3} ${ry - k - 5}L${x + w + d + 6} ${t - k + 5}L${x + w + 5} ${t + 6}z`;
  s += P(face, roof) + dim(face, 0.1) + P(`M${rx} ${ry - 4}L${x - 5} ${t + 6}l4 3L${rx} ${ry + 4}L${x + w + 1} ${t + 9}l4 -3z`, roof);
  s += L(`M${rx + d * 0.25} ${ry - k * 0.25 + 5}l${w * 0.4} ${a * 0.78}M${rx + d * 0.5} ${ry - k * 0.5 + 5}l${w * 0.42} ${a * 0.8}M${rx + d * 0.76} ${ry - k * 0.76 + 5}l${w * 0.42} ${a * 0.8}`, INK, 1.2, 'opacity=".4"');
  return s;
}
export interface TowerLook { wall?: string; top?: 'crenel' | 'cone' | 'flat' | 'broken'; roof?: string; door?: boolean; slits?: number; lit?: boolean }
/** A round tower. (x, y) is the middle of its foot. */
export function tower(x: number, y: number, w: number, h: number, o: TowerLook = {}) {
  const { wall = C.stone, top = 'crenel', roof = C.blue, door = false, slits = 2, lit: glow = false } = o, r = w / 2, t = y - h, b = w * 0.14, pane = glow ? C.glow : '#3c3a42';
  let s = '';
  const crown = top === 'broken' ? `L${x - r} ${t + 10}l${w * 0.18} -12l${w * 0.16} 9l${w * 0.2} -16l${w * 0.16} 20l${w * 0.14} -7L${x + r} ${t + 16}` : `L${x - r} ${t}Q${x} ${t + b * 1.4} ${x + r} ${t}`;
  s += P(`M${x - r} ${y}${crown}V${y}Q${x} ${y + b * 1.8} ${x - r} ${y}z`, wall) + dim(`M${x + r * 0.25} ${t + b}Q${x + r * 0.7} ${t + b * 0.6} ${x + r} ${t + (top === 'broken' ? 16 : 0)}V${y}Q${x + r * 0.7} ${y + b * 0.8} ${x + r * 0.25} ${y + b * 0.9}z`, 0.22);
  s += L(`M${x - r * 0.7} ${y - h * 0.24}h${w * 0.18}M${x - r * 0.15} ${y - h * 0.42}h${w * 0.2}M${x - r * 0.75} ${y - h * 0.6}h${w * 0.16}M${x + r * 0.1} ${y - h * 0.12}h${w * 0.2}M${x - r * 0.3} ${y - h * 0.8}h${w * 0.18}`, INK, 1.2, 'opacity=".45"');
  for (let i = 0; i < slits; i++) s += P(`M${x - 3 + (i % 2) * 7 - 2} ${t + h * (0.26 + i * 0.26)}v-9q3 -4 6 0v9z`, pane, 1.5);
  if (door) s += P(`M${x - 6} ${y + b * 0.8}v-15q6 -8 12 0v15z`, C.woodD, 1.8);
  if (top === 'crenel') s += P(`M${x - r - 4} ${t + 2}v-13h${w * 0.2}v6h${w * 0.14}v-6h${w * 0.2}v7h${w * 0.14}v-7h${w * 0.2}v6h${w * 0.08}v7Q${x} ${t + 8 + b} ${x - r - 4} ${t + 2}z`, wall) + dim(`M${x + r * 0.4} ${t + 6}v-6h${r * 0.72}v4z`, 0.2);
  if (top === 'cone') { const q = `M${x - r - 6} ${t + 3}Q${x - r * 0.3} ${t - w * 0.5} ${x} ${t - w * 1.25}Q${x + r * 0.3} ${t - w * 0.5} ${x + r + 6} ${t + 3}Q${x} ${t + 6 + b} ${x - r - 6} ${t + 3}z`; s += P(q, roof) + dim(`M${x} ${t - w * 1.25}Q${x + r * 0.3} ${t - w * 0.5} ${x + r + 6} ${t + 3}Q${x + r * 0.6} ${t + 6 + b * 0.7} ${x + r * 0.2} ${t + 6 + b}z`, 0.25); }
  return s;
}
export const flag = (x: number, y: number, col: string = C.red, h = 24) => L(`M${x} ${y}v${-h}`, INK, 2.4) + `<g transform="translate(${x} ${y - h})"><path class="mm-flag" d="M1 0Q9 -4 15 1T28 0L24 6L28 13Q21 9 15 13T1 12z" fill="${col}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/></g>`;

/** A round-headed tree. (x, y) is its foot; about 46 high at scale 1. */
export function oak(x: number, y: number, s = 1, leaf: string = C.leaf) {
  return G(x, y, s, P('M-4 0Q-3 -10 -5 -18H5Q3 -10 5 0Q0 3 -4 0z', C.woodD, 2) + P('M-17 -14Q-27 -19 -21 -28Q-24 -39 -12 -41Q-6 -51 5 -46Q17 -48 18 -36Q27 -30 20 -21Q17 -12 7 -15Q-4 -9 -17 -14z', leaf, 2.2) +
    dim('M20 -21Q17 -12 7 -15Q-4 -9 -17 -14Q-4 -17 3 -22Q14 -24 18 -36Q27 -30 20 -21z', 0.26) + L('M-12 -30q4 -5 9 -3M2 -36q5 -3 8 1M-6 -21q4 -3 8 -1', INK, 1.3, 'opacity=".5"') + lit('M-19 -28Q-20 -37 -11 -39Q-6 -47 3 -44Q-6 -41 -8 -35Q-16 -35 -19 -28z', 0.3));
}
export function pine(x: number, y: number, s = 1, col: string = C.pine, snow = false) {
  return G(x, y, s, P('M-3 0v-9h6v9z', C.woodD, 1.8) + P('M0 -58L9 -41L5 -42L14 -26L8 -27L18 -8Q0 -3 -18 -8L-8 -27L-14 -26L-5 -42L-9 -41z', col, 2) + dim('M0 -58L9 -41L5 -42L14 -26L8 -27L18 -8Q9 -5 2 -5z', 0.28) +
    (snow ? P('M0 -58L9 -41L4 -44L0 -40L-4 -44L-9 -41zM-12 -28L-5 -42L0 -36L-3 -30zM-16 -11L-8 -27L0 -20L-5 -13z', C.snow, 0) : ''));
}
export function deadwood(x: number, y: number, s = 1) {
  return G(x, y, s, P('M-5 0Q-2 -14 -6 -26L-19 -38L-17 -41L-5 -33L-7 -49L-3 -49L-1 -33L10 -47L13 -45L3 -26Q2 -12 6 0z', '#8c7458', 2) + L('M-14 -37l-8 0M8 -43l8 -1M-1 -20l2 10', INK, 1.4));
}
export const rock = (x: number, y: number, s = 1, col: string = C.stone) => G(x, y, s, P('M-14 0Q-17 -9 -8 -15L4 -17Q14 -12 14 0Q0 4 -14 0z', col, 2) + dim('M4 -17Q14 -12 14 0Q7 3 1 2Q8 -6 4 -17z', 0.22));
export const stoneUp = (x: number, y: number, w: number, h: number, lean = 0) => P(`M${x - w / 2} ${y}Q${x - w * 0.6 + lean * 0.5} ${y - h * 0.6} ${x - w * 0.4 + lean} ${y - h}Q${x + lean} ${y - h * 1.12} ${x + w * 0.42 + lean} ${y - h * 0.95}Q${x + w * 0.6 + lean * 0.4} ${y - h * 0.5} ${x + w / 2} ${y}Q${x} ${y + 4} ${x - w / 2} ${y}z`, C.stone) +
  dim(`M${x + w * 0.1 + lean} ${y - h * 1.06}L${x + w * 0.42 + lean} ${y - h * 0.95}Q${x + w * 0.6 + lean * 0.4} ${y - h * 0.5} ${x + w / 2} ${y}Q${x + w * 0.3} ${y + 2} ${x + w * 0.15} ${y + 2}z`, 0.24);
/** Open water: a sandy edge, a soft line and a few ripples. */
export const pool = (rx: number, ry: number, col: string = C.water, y = 0, x = 0) => {
  const blob = (a: number, b: number) => `M${n(x - a)} ${n(y + b * 0.1)}C${n(x - a * 1.02)} ${n(y - b * 0.62)} ${n(x - a * 0.62)} ${n(y - b * 1.02)} ${n(x - a * 0.14)} ${n(y - b * 0.94)}C${n(x + a * 0.3)} ${n(y - b * 0.88)} ${n(x + a * 0.98)} ${n(y - b * 0.92)} ${n(x + a)} ${n(y - b * 0.06)}C${n(x + a * 1.02)} ${n(y + b * 0.72)} ${n(x + a * 0.5)} ${n(y + b * 1.02)} ${n(x)} ${n(y + b * 0.96)}C${n(x - a * 0.52)} ${n(y + b * 0.92)} ${n(x - a * 0.98)} ${n(y + b * 0.8)} ${n(x - a)} ${n(y + b * 0.1)}z`;
  return `<path d="${blob(rx + 5, ry + 4)}" fill="#e6d7a6" opacity=".75"/>` + P(blob(rx, ry), col, 1.7) + L(`M${n(x - rx * 0.6)} ${n(y - ry * 0.2)}q${n(rx * 0.1)} -3.5 ${n(rx * 0.2)} 0t${n(rx * 0.2)} 0M${n(x + rx * 0.1)} ${n(y + ry * 0.42)}q${n(rx * 0.1)} -3.5 ${n(rx * 0.2)} 0t${n(rx * 0.2)} 0`, '#f2fbfa', 2, 'opacity=".7"');
};
export const reeds = (x: number, y: number, s = 1) => G(x, y, s, L('M-8 0Q-10 -16 -13 -26M-2 0Q-2 -20 -4 -34M4 0Q6 -18 10 -30M9 0Q13 -12 17 -18', '#6d7f3c', 2.4) + P('M-15 -34q3 -3 4 0l-1 9h-3zM-6 -43q3 -3 4 0v10h-4zM10 -39q4 -2 4 1l-3 9l-3 -1z', '#7a4a24', 1.4));
export const fence = (x: number, y: number, k: number) => L(Array.from({ length: k }, (_, i) => `M${x + i * 11} ${y - i * 0.8}v-12`).join('') + `M${x - 3} ${y - 8}l${k * 11 - 5} ${-k * 0.8}M${x - 3} ${y - 3}l${k * 11 - 5} ${-k * 0.8}`, C.woodD, 2.6);
export const barrel = (x: number, y: number, s = 1) => G(x, y, s, P('M-8 0Q-11 -10 -8 -20H8Q11 -10 8 0Q0 3 -8 0z', C.wood, 2) + L('M-9.500 -6Q0 -3 9.500 -6M-9.500 -14Q0 -11 9.500 -14', INK, 1.6) + E(0, -20, 8, 2.6, C.woodL, 1.8));
export const smoke = (x: number, y: number) => live('mm-smoke', x, y, '<circle r="5"/><circle r="6"/><circle r="5"/>');
export const flame = (x: number, y: number, s = 1) => live('mm-fire', x, y, `<g transform="scale(${s})"><path d="M0 0Q-12 -4 -9 -16Q-7 -12 -4 -14Q-6 -24 2 -32Q2 -22 7 -18Q9 -21 8 -24Q14 -12 9 -4Q6 0 0 0z" fill="${C.fire}" stroke="${INK}" stroke-width="1.6"/><path d="M0 -1Q-6 -4 -4 -11Q-1 -9 0 -17Q5 -11 5 -6Q4 -1 0 -1z" fill="${C.glow}"/></g>`);
/** Lamplight. Whatever draws this has to have the `mm-lamp` gradient in it. */
export const lampGlow = (x: number, y: number, r = 20) => live('mm-glow', x, y, `<circle r="${r * 1.25}" fill="url(#mm-lamp)"/>`);
export const LAMP = '<radialGradient id="mm-lamp"><stop offset="0" stop-color="#fff1b0" stop-opacity=".75"/><stop offset=".45" stop-color="#ffdf7a" stop-opacity=".38"/><stop offset="1" stop-color="#ffd76a" stop-opacity="0"/></radialGradient>';
/** Legs, posts and poles: a line with ink on both sides. */
export const bar = (d: string, col: string, w = 3) => L(d, INK, w + 2.6) + L(d, col, w);
