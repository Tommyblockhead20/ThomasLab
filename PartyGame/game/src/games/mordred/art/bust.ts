// What everybody in Minions of Mordred is put together from: faces, hair, hats, clothes and things to hold. Each is a bust on a 240 by 272
// card. The people are in locals.ts and the animals in creatures.ts. Groups with a `loc-` class are what locals.css moves.
//
// Things that give a drawing away, so check a new one for them: a tool has to carry on below the fist that holds it, hang from the hand if
// it is heavy, and be held by its handle; hair stops at the brim of a hat; nothing sticks out past the edge it is meant to be inside.
import { C, dim, E, G, INK, L, lit, O, P } from './ink';

export const W = 3.2;
export const p = (d: string, fill = 'none', w = W, more = '') => P(d, fill, w, more);
export const g = (cls: string, inner: string, more = '') => `<g class="${cls}" ${more}>${inner}</g>`;
/** A line with ink on both sides of it: straps, ropes, thin poles. */
export const cord = (d: string, col: string, w: number) => L(d, INK, w + 4) + L(d, col, w);
export const mirror = (inner: string) => `<g transform="translate(240 0) scale(-1 1)">${inner}</g>`;

export interface Face { skin?: string; shape?: 'round' | 'long' | 'square'; brow?: string; browAt?: number; nose?: 'button' | 'long' | 'hook' | 'big'; old?: boolean; cheeks?: boolean; look?: number; lashes?: boolean; stubble?: boolean; freckles?: boolean }
export const HEAD = { round: 'M72 112Q70 60 120 58Q170 60 168 112Q168 160 120 166Q72 160 72 112z', long: 'M78 108Q76 58 120 56Q164 58 162 108Q164 152 120 174Q76 152 78 108z', square: 'M74 108Q72 58 120 57Q168 58 166 108L162 146Q144 168 120 168Q96 168 78 146z' };
/** The shaded side, drawn just inside each outline. */
export const SHADE = { round: 'M146 66Q168 78 167 112Q167 153 130 164Q152 140 150 108Q152 84 146 66z', long: 'M142 63Q162 76 161 108Q162 148 126 170Q148 144 145 108Q148 82 142 63z', square: 'M144 65Q166 78 165 108L161 145Q147 163 128 167Q150 146 149 108Q150 84 144 65z' };
export function face(f: Face) {
  const { skin = '#f3c6a2', shape = 'round', brow = '#5b3a22', browAt = 0, nose = 'button', old = false, cheeks = true, look = 0, lashes = false, stubble = false, freckles = false } = f, dark = '#a4552f', ear = shape === 'long' ? 77 : 73;
  let s = O(ear, 116, 10, skin, W) + O(240 - ear, 116, 10, skin, W) + L(`M${ear - 3} 113q-3 3 1 7M${243 - ear} 113q3 3 -1 7`, INK, 1.8, 'opacity=".5"') + p(HEAD[shape], skin) + dim(SHADE[shape], 0.13);
  if (stubble) s += '<path d="M81 134Q92 162 120 164Q148 162 159 134Q146 146 120 141Q94 146 81 134z" fill="#5a4a40" opacity=".26"/>';
  if (cheeks) s += '<ellipse cx="91" cy="134" rx="9" ry="6" fill="#e8735a" opacity=".36"/><ellipse cx="149" cy="134" rx="9" ry="6" fill="#e8735a" opacity=".36"/>';
  if (freckles) s += `<g fill="${dark}" opacity=".6">${[[87, 129], [94, 133], [86, 136], [146, 133], [153, 129], [154, 136]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.700"/>`).join('')}</g>`;
  if (old) s += L('M88 126q4 3 8 2M152 126q-4 3 -8 2M106 84q14 -4 28 0', dark, 2, 'opacity=".5"');
  s += g('loc-lids', E(101, 115, 9.5, 11, '#fff', 2.4) + E(139, 115, 9.5, 11, '#fff', 2.4) + O(102.5 + look * 4, 117, 5, INK, 0) + O(140.5 + look * 4, 117, 5, INK, 0) + O(104.5 + look * 4, 115, 1.7, '#fff', 0) + O(142.5 + look * 4, 115, 1.7, '#fff', 0) + (lashes ? L('M92 108q-3 -1 -6 -4M148 108q3 -1 6 -4', INK, 2.8) : ''));
  s += g('loc-brows', L(`M90 ${100 + browAt}Q100 ${94 - browAt} 110 ${99 - browAt}M130 ${99 - browAt}Q140 ${94 - browAt} 150 ${100 + browAt}`, brow, 5));
  return s + { button: L('M113 128Q112 136 120 137Q128 136 127 128', INK, 2.8), long: L('M118 114Q111 136 118 141Q126 143 127 135', INK, 2.8), hook: L('M119 112Q108 126 111 139Q118 145 127 138', INK, 2.8), big: p('M108 128Q105 141 120 142Q135 141 132 128Q126 119 120 119Q114 119 108 128z', '#ec9c7a', 2.8) }[nose];
}
/** Shut, with a bit of an expression, until they talk. */
export const mouth = (mood: number, y = 151, w = 12) => g('loc-shut', L(`M${120 - w} ${y - mood * 2}Q120 ${y + mood * 6} ${120 + w} ${y - mood * 2}`, INK, 3)) +
  g('loc-mouth', `<ellipse cx="120" cy="${y}" rx="${w}" ry="6" fill="#6b1f2a" stroke="${INK}" stroke-width="2.600"/><path d="M${120 - w * 0.6} ${y + 3}Q120 ${y - 1} ${120 + w * 0.6} ${y + 3}Q120 ${y + 6} ${120 - w * 0.6} ${y + 3}z" fill="#e8827c"/>`, `style="transform-origin:120px ${y}px"`);

export type Wear = 'tunic' | 'apron' | 'robe' | 'coat' | 'furs' | 'mail' | 'shawl' | 'king';
export function body(kind: Wear, a: string, b: string) {
  let s = p('M104 156V194Q120 206 136 194V156z', 'SKIN') + dim('M105 168Q120 178 135 168V178Q120 189 105 179z', 0.22) + p('M22 272Q26 204 84 188Q120 178 156 188Q214 204 218 272z', a) + dim('M158 189Q212 206 217 271H178Q186 226 158 189z', 0.17);
  if (kind === 'tunic') s += p('M97 186L120 218L143 186Q120 179 97 186z', 'SKIN', 0) + cord('M96 187L120 220L144 187', b, 6) + L('M108 197L130 205M132 197L110 205', INK, 2);
  if (kind === 'apron') s += cord('M99 187Q120 203 141 187', b === '#f6f0e0' || b === '#f6ecd2' ? a : b, 4) + p('M84 190L92 186L103 218L94 220zM156 190L148 186L137 218L146 220z', b, 2.8) + p('M92 216H148L153 272H87z', b) + p('M106 238H134V254Q120 258 106 254z', b, 2.2);
  if (kind === 'robe') s += p('M90 186Q120 206 150 186Q157 194 152 202Q120 222 88 202Q83 194 90 186z', b) + L('M94 228Q88 250 90 271M120 228V271M148 228Q154 250 150 271', INK, 2.4, 'opacity=".45"');
  if (kind === 'coat') s += p('M99 186L120 212L141 186Q120 179 99 186z', '#f1e6cc') + L('M120 212V272', INK, 2.6) + p('M99 185L82 202L106 222L119 212zM141 185L158 202L134 222L121 212z', b) + O(127, 236, 3.6, C.gold, 2) + O(127, 256, 3.6, C.gold, 2);
  if (kind === 'furs') s += p('M70 202Q62 184 80 184Q88 172 102 180Q112 172 122 180Q134 172 142 181Q156 172 162 185Q180 185 172 204Q178 218 160 216Q152 229 138 219Q126 230 114 220Q100 229 92 217Q74 219 70 202z', b) + L('M84 198l5 8M104 194l3 9M124 194l1 9M146 196l-3 9M162 198l-4 8', INK, 2, 'opacity=".5"');
  if (kind === 'mail') s += L(Array.from({ length: 4 }, (_, j) => [0, 1, 2].map((i) => `M${46 + i * 13 - j * 1.5} ${212 + j * 14}q4 5 8 0M${162 + i * 13 + j * 1.5} ${212 + j * 14}q4 5 8 0`).join('')).join(''), INK, 1.8, 'opacity=".4"') + p('M92 186L120 202L148 186L160 194L154 272H86L80 194z', b) + 'BADGE';
  if (kind === 'shawl') s += p('M84 188Q120 212 156 188Q196 202 204 236L176 242L150 224L120 256L90 224L64 242L36 236Q44 202 84 188z', b) + L('M54 226l-5 12M74 230l-5 10M166 230l5 10M186 226l5 12M108 234l-3 10M132 234l3 10', INK, 2, 'opacity=".45"') + O(120, 214, 6.5, C.gold, 2.4);
  if (kind === 'king') s += p('M84 188Q120 216 156 188Q200 202 212 246Q196 254 180 244Q166 252 152 240L120 262L88 240Q74 252 60 244Q44 254 28 246Q40 202 84 188z', '#fbf7ec') + [[62, 226], [84, 214], [100, 236], [140, 236], [156, 214], [178, 226], [46, 240], [194, 240]].map(([x, y]) => L(`M${x} ${y}l2 7`, INK, 3.4)).join('') + p('M106 206L120 212L134 206L130 224L120 230L110 224z', b) + O(120, 217, 4, C.gold, 2);
  return s;
}

export const star = (x: number, y: number, r: number) => p(`M${Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5 - Math.PI / 2, q = i % 2 ? r * 0.44 : r; return `${(x + Math.cos(a) * q).toFixed(1)} ${(y + Math.sin(a) * q).toFixed(1)}`; }).join('L')}z`, C.gold, 2);
export const BADGE = {
  redcross: p('M114 212h12v16h15v12h-15v24h-12v-24h-15v-12h15z', C.red, 2.4),
  keys: `<circle cx="120" cy="222" r="9" fill="none" stroke="${INK}" stroke-width="8"/>` + p('M116 230h8v32h-8zM124 246h8v5h-8zM124 254h8v5h-8z', C.gold, 2) + `<circle cx="120" cy="222" r="9" fill="none" stroke="${C.gold}" stroke-width="4"/>`,
  // The green sash that got him into trouble with the Green Knight.
  sash: p('M88 192L104 189L155 256L154 272H140z', C.leaf, 2.6),
  cup: p('M106 216H134Q134 240 123 243V254H132V261H108V254H117V243Q106 240 106 216z', C.gold, 2.4),
  bars: p('M85 216Q120 228 155 216L156 230Q120 242 84 230zM85 246Q120 258 155 246L154 260Q120 272 86 260z', '#fbf7ec', 2.4),
  moon: p('M128 214A24 24 0 1 0 128 262A28 28 0 0 1 128 214z', '#d9dce4', 2.4),
};

export const beard = {
  tash: (c: string) => p('M120 141Q105 134 92 145Q83 154 76 147Q79 162 97 159Q112 157 120 148Q128 157 143 159Q161 162 164 147Q157 154 148 145Q135 134 120 141z', c),
  short: (c: string) => p('M75 122Q73 176 120 184Q167 176 165 122Q157 142 146 141Q132 134 120 141Q108 134 94 141Q83 142 75 122z', c) + L('M96 162l3 9M112 168l1 9M129 168l-1 9M145 162l-4 9', INK, 2, 'opacity=".4"'),
  long: (c: string) => p('M77 122Q70 172 88 208Q104 244 120 254Q136 244 152 208Q170 172 163 122Q156 142 146 141Q132 134 120 141Q108 134 94 141Q84 142 77 122z', c) + dim('M148 141Q157 141 163 122Q170 172 152 208Q136 244 122 253Q144 200 148 141z', 0.12) + L('M100 166Q99 192 112 222M120 170V230M140 166Q141 192 129 222', INK, 2.2, 'opacity=".38"'),
  wild: (c: string) => p('M74 118Q60 126 56 144L66 146Q50 158 48 176L62 174Q52 188 54 204L74 200Q70 212 76 224L94 216Q98 230 108 240Q114 232 120 224Q126 232 132 240Q142 230 146 216L164 224Q170 212 166 200L186 204Q188 188 178 174L192 176Q190 158 174 146L184 144Q180 126 166 118Q157 142 146 140Q132 134 120 141Q108 134 94 140Q83 142 74 118z', c) + L('M88 168l-6 20M106 176l-3 24M134 176l3 24M152 168l6 20', INK, 2.2, 'opacity=".4"'),
  goatee: (c: string) => p('M103 157Q104 176 120 188Q136 176 137 157Q120 166 103 157z', c) + p('M120 142Q106 137 97 146Q108 152 120 147Q132 152 143 146Q134 137 120 142z', c, 2.6),
};
export const hair = {
  sides: (c: string) => { const s = p('M80 126Q66 118 67 100Q68 86 78 84Q84 92 82 104Q80 114 80 126z', c); return s + mirror(s); },
  crop: (c: string) => p('M71 108Q62 62 98 50Q122 40 148 52Q178 66 169 108Q163 96 160 86Q142 88 128 78Q112 90 82 86Q78 98 71 108z', c),
  long: (c: string) => p('M66 98Q56 44 120 42Q184 44 174 98Q184 142 176 180Q166 192 154 184Q160 140 157 94Q138 90 122 74Q106 92 83 94Q80 140 86 184Q74 192 64 180Q56 142 66 98z', c),
  braids: (c: string) => { const one = p('M66 116Q54 124 61 134Q51 142 59 152Q50 160 57 170Q52 178 60 186H70Q77 178 71 170Q79 161 71 152Q80 143 72 134Q79 124 72 114z', c) + p('M59 185h13v8h-13z', C.red, 2.4) + p('M60 193q5 12 6 0q3 10 5 0z', c, 2); return p('M70 108Q60 48 120 44Q180 48 170 108Q163 94 156 86Q134 84 120 70Q106 84 84 86Q77 94 70 108z', c) + one + mirror(one); },
  bun: (c: string) => O(120, 38, 20, c, W) + L('M110 32q10 -7 20 2', INK, 2.2, 'opacity=".4"') + p('M70 108Q62 52 120 48Q178 52 170 108Q160 84 120 76Q80 84 70 108z', c) + L('M100 60q-14 8 -20 22M140 60q14 8 20 22', INK, 2.2, 'opacity=".4"'),
};
/** Parted hair, for the front of somebody whose hair is `back` and who has no hat to hide where it starts. Goes in `extra`. */
export const fringe = (c: string) => p('M66 104Q54 43 120 41Q186 43 174 104Q167 88 148 81Q130 75 121 61Q111 77 92 82Q74 89 66 104z', c) + L('M121 62Q119 54 122 48M96 80Q104 74 110 64M146 80Q136 74 131 66', INK, 2, 'opacity=".4"');
export const hat = {
  turban: (c: string) => p('M66 96Q58 50 104 40Q150 28 172 62Q184 84 172 98Q120 74 66 96z', c) + L('M68 82Q110 48 168 62M78 60Q120 52 174 82M66 92Q90 68 130 42', INK, 2.4, 'opacity=".4"') + p('M112 72L120 60L128 72L120 86z', C.gold, 2.4) + p('M116 62Q104 40 116 22Q132 36 124 62z', '#fbf7ec', 2.4),
  jester: () => p('M66 98Q58 70 40 66Q24 66 20 84Q14 44 52 34Q94 28 118 64L120 82Q88 82 66 98z', C.red) + p('M174 98Q182 70 200 66Q216 66 220 84Q226 44 188 34Q146 28 122 64L120 82Q152 82 174 98z', C.leaf) + p('M96 60Q100 26 120 8Q140 26 144 60L120 84z', C.gold) + O(20, 88, 7, C.gold, 2.4) + O(220, 88, 7, C.gold, 2.4) + O(120, 6, 7, C.gold, 2.4) + p('M64 98Q120 72 176 98L174 108Q120 84 66 108z', '#fbf7ec', 2.6),
  saucepan: () => cord('M166 66L222 50', C.woodD, 8) + p('M160 60h16v14h-16z', C.slateD, 2.4) + p('M74 88L78 36Q120 28 162 36L166 88Q120 72 74 88z', C.slate) + dim('M144 34L162 36L166 88Q156 84 146 82z', 0.22) + p('M68 90Q120 70 172 90L171 98Q120 80 69 98z', '#8f96a4', 2.6) + lit('M86 44L84 76L92 74L95 43z', 0.4),
  hood: (c: string) => p('M56 178Q40 60 120 34Q200 60 184 178L166 168Q180 96 120 74Q60 96 74 168z', c) + dim('M136 40Q198 66 184 178L166 168Q178 104 136 40z', 0.18),
  circlet: (c: string = C.gold, gem: string = C.blue) => p('M67 88Q120 58 173 88L173 95Q120 66 67 95z', c, 2.6) + p('M120 62L128 72L120 83L112 72z', gem, 2.4),
  wizard: (c: string) => p('M78 86Q92 44 122 8Q136 -4 148 14Q146 26 135 24Q152 52 162 86Q120 68 78 86z', c) + dim('M135 24Q152 52 162 86Q152 81 142 79Q142 50 128 28z', 0.2) + star(112, 56, 9) + star(131, 40, 5.5) + star(142, 64, 6.5) + p('M54 94Q120 62 186 94Q190 106 176 106Q120 84 64 106Q50 106 54 94z', c),
  straw: (c: string = C.thatch, band: string = C.red) => p('M40 84Q74 68 120 68Q166 68 200 84Q206 94 194 96Q160 82 120 82Q80 82 46 96Q34 94 40 84z', c) + p('M82 75Q80 32 120 30Q160 32 158 75Q120 65 82 75z', c) + p('M82 75V62Q120 52 158 62V75Q120 65 82 75z', band, 2.6) + L('M96 48q8 -8 18 -9M60 84l12 -4M168 80l12 4', INK, 2, 'opacity=".4"'),
  cap: (c: string) => p('M70 90Q60 42 108 38Q158 32 170 68Q178 86 168 92Q120 74 70 90z', c) + dim('M150 44Q176 56 169 89Q158 84 148 82Q160 64 150 44z', 0.18) + p('M66 90Q120 70 174 90L172 101Q120 82 68 101z', c),
  feather: (c: string) => p('M96 62Q66 44 52 8Q92 18 110 52z', '#f6ecd2') + L('M102 57Q78 40 60 16', INK, 2) + p('M66 90Q70 48 118 43Q168 46 198 80Q160 78 66 90z', c) + p('M62 91Q110 74 200 82Q197 95 168 94Q110 91 67 102z', c),
  kerchief: (c: string) => p('M165 92Q190 96 197 118Q184 116 177 122Q176 106 162 100z', c) + p('M68 104Q62 46 120 44Q178 46 172 104Q150 80 120 80Q90 80 68 104z', c) + `<g fill="#fff" opacity=".7">${[[96, 66, 4], [120, 58, 4], [146, 66, 4], [108, 74, 3], [134, 74, 3]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`,
  fur: (c: string) => p('M60 99Q51 88 63 80Q57 52 84 50Q96 30 120 36Q144 28 156 50Q183 52 177 80Q189 88 180 99Q166 90 156 97Q138 85 120 93Q102 85 84 97Q74 90 60 99z', c) + L('M76 68l8 9M98 54l5 10M120 50v11M142 54l-5 10M164 68l-8 9', INK, 2.2, 'opacity=".45"'),
  helm: (c = '#aab3bf') => p('M68 98Q60 40 120 34Q180 40 172 98Q120 82 68 98z', c) + dim('M134 36Q180 46 172 96Q164 93 157 92Q162 60 134 36z', 0.2) + p('M66 95Q120 78 174 95L173 105Q120 88 67 105z', C.gold, 2.6) + p('M114 88H126V122L120 128L114 122z', c, 2.8) + O(120, 34, 5, C.gold, 2.4),
  toque: (c = '#fbf7ec') => p('M76 76Q54 66 66 38Q84 16 108 26Q130 8 154 24Q184 28 174 58Q170 72 162 76z', c) + L('M96 46q3 12 1 22M120 40v26M144 46q-3 12 -1 22', INK, 2, 'opacity=".35"') + p('M74 74Q120 60 166 74L164 96Q120 80 76 96z', c) + '<path d="M152 24Q176 30 173 52Q164 50 162 42Q154 40 152 24z" fill="#4a3a32" opacity=".55"/>',
  miner: () => p('M112 50h16v-14h-16z', '#fbf4df', 2.6) + g('loc-flame', p('M120 36Q111 28 116 18Q119 22 121 13Q130 23 127 30Q125 35 120 36z', C.fire, 2.4)) + p('M70 94Q66 46 120 44Q174 46 170 94Q120 76 70 94z', '#9a7a4a') + p('M62 96Q120 72 178 96Q176 104 168 102Q120 86 72 102Q64 104 62 96z', '#9a7a4a') + p('M106 60h28v-9h-28z', C.slate, 2.6),
  wolf: () => p('M86 40L82 6L108 26zM154 40L158 6L132 26z', '#767c8a') + p('M54 178Q40 62 88 34Q120 14 152 34Q200 62 186 178L166 170Q176 100 152 84Q120 74 88 84Q64 100 74 170z', '#767c8a') + p('M92 62Q96 40 120 36Q144 40 148 62Q142 82 130 92Q120 98 110 92Q98 82 92 62z', '#a3a9b6') + L('M102 60q5 4 10 1M138 60q-5 4 -10 1', INK, 2.8) + E(120, 90, 7.5, 5, C.dark, 2) + L('M62 118l-6 5M64 142l-6 4M178 118l6 5M176 142l6 4', INK, 2.4, 'opacity=".45"'),
  leaves: () => p('M68 94Q90 72 120 70Q150 72 172 94Q150 82 120 82Q90 82 68 94z', C.woodD, 2.6) + [[76, 84, -52], [90, 73, -36], [105, 67, -16], [120, 65, 0], [135, 67, 16], [150, 73, 36], [164, 84, 52]].map(([x, y, a], i) => `<g transform="translate(${x} ${y}) rotate(${a})">${p('M0 8Q-10 -4 0 -20Q10 -4 0 8z', i % 2 ? C.leaf : C.leafL, 2.4)}</g>`).join('') + O(97, 78, 3.6, C.red, 2) + O(143, 78, 3.6, C.red, 2),
  frog: () => p('M76 94Q68 40 120 26Q172 40 164 94Q120 78 76 94z', C.leaf) + O(97, 35, 13, C.leafL, W) + O(143, 35, 13, C.leafL, W) + O(98, 36, 6, INK, 0) + O(142, 36, 6, INK, 0) + L('M96 64Q120 77 144 64', INK, 3) + p('M72 96Q120 78 168 96L167 106Q120 88 73 106z', C.gold, 2.6),
  pilgrim: () => p('M44 86Q80 66 120 68Q160 66 196 86Q200 96 188 97Q160 83 120 83Q80 83 52 97Q40 96 44 86z', '#8a7355') + p('M84 75Q86 36 120 34Q154 36 156 75Q120 65 84 75z', '#8a7355') + p('M120 64Q104 58 108 48Q120 38 132 48Q136 58 120 64z', '#f6ecd2', 2.4) + L('M120 62V44M120 62L112 47M120 62L128 47', INK, 1.6),
  curlers: () => [[84, 66, -36], [105, 52, -13], [135, 52, 13], [156, 66, 36]].map(([x, y, a]) => `<g transform="rotate(${a} ${x} ${y})">${p(`M${x - 11} ${y - 8}h22q3 8 0 16h-22q-3 -8 0 -16z`, '#e88fa8', 2.8)}${L(`M${x - 4} ${y - 7}v14M${x + 4} ${y - 7}v14`, INK, 1.8)}</g>`).join(''),
  veil: () => '<path d="M52 90Q80 80 120 80Q160 80 188 90L180 180Q120 202 60 180z" fill="#fff" opacity=".22"/>' + L('M52 90L60 180Q120 202 180 180L188 90', INK, 2, 'opacity=".35"') + p('M36 82Q74 64 120 64Q166 64 204 82Q210 94 196 95Q160 80 120 80Q80 80 44 95Q30 94 36 82z', C.thatch) + p('M82 70Q82 28 120 26Q158 28 158 70Q120 60 82 70z', C.thatch) + p('M82 70V58Q120 48 158 58V70Q120 60 82 70z', C.leaf, 2.6),
  crown: () => p('M72 92L66 54L88 70L104 42L120 66L136 42L152 70L174 54L168 92Q120 76 72 92z', C.gold) + dim('M152 70L174 54L168 92Q158 88 148 86z', 0.2) + O(120, 74, 5, C.red, 2.2) + O(94, 78, 3.6, C.blue, 2) + O(146, 78, 3.6, C.blue, 2),
};
/** What shows of a head of hair once a hat is on. */
export const under = (inner: string, y = 88) => `<svg x="0" y="${y}" width="240" height="${272 - y}" viewBox="0 ${y} 240 ${272 - y}" style="width:240px;height:${272 - y}px;overflow:hidden">${inner}</svg>`;

/** A closed hand round something upright. */
export const fist = (x: number, y: number, skin: string) => G(x, y, 1, p('M-12 -8Q-13 -14 -5 -14H7Q14 -13 14 -6V7Q13 14 5 14H-6Q-13 13 -12 5z', skin) + L('M-12 -4.500H4M-12 4H4', INK, 2.2) + p('M2 -13Q13 -14 14 -5Q9 1 1 -3Q-1 -9 2 -13z', skin, 2.4));
/** An open hand with something standing on it. */
export const palm = (x: number, y: number, skin: string) => G(x, y, 1, p('M-22 -4Q-24 -10 -17 -10Q-8 -3 8 -4Q18 -5 21 -11Q27 -10 24 -2Q18 12 2 13Q-16 12 -22 -4z', skin) + L('M-9 9q-6 -3 -9 -8M2 11q-5 -3 -7 -7', INK, 2, 'opacity=".5"'));
/** The near arm, from the elbow just out of the picture up to the wrist. */
export const sleeve = (x: number, y: number, col: string) => p(`M146 272Q154 250 ${x - 13} ${y + 6}Q${x} ${y + 16} ${x + 13} ${y + 8}Q${Math.max(x + 14, 206)} 250 208 272z`, col) + L(`M${x - 15} ${y + 13}Q${x} ${y + 23} ${x + 13} ${y + 15}`, INK, 2.2, 'opacity=".5"');
export const pole = (x: number, top: number, col: string = C.wood, w = 8) => p(`M${x - w / 2} 274V${top}h${w}V274z`, col, 2.8);
export const shine = (x: number, y: number, r: number, col: string = C.glow) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${col}" opacity=".22"/><circle cx="${x}" cy="${y}" r="${r * 0.66}" fill="${col}" opacity=".25"/>`;
export const bee = (x: number, y: number) => G(x, y, 1, E(-3, -7, 4, 6, '#fff', 1.8, 'transform="rotate(-24)"') + E(4, -7, 4, 6, '#fff', 1.8, 'transform="rotate(18)"') + E(0, 0, 9, 6, C.gold, 2) + L('M-2 -5.500V5.500M3 -5V5', INK, 2.2) + `<circle cx="-6" cy="-1" r="1.200" fill="${INK}"/>`);
export const ear = (x: number, y: number, a: number) => `<g transform="translate(${x} ${y}) rotate(${a})">${[0, -9, -18].map((d) => p(`M0 ${d}Q-9 ${d - 3} -7 ${d - 13}Q0 ${d - 9} 0 ${d}zM0 ${d}Q9 ${d - 3} 7 ${d - 13}Q0 ${d - 9} 0 ${d}z`, C.gold, 2)).join('')}${p('M0 -22Q-5 -30 0 -38Q5 -30 0 -22z', C.gold, 2)}</g>`;

/** Where the hand is, and what is in it. `open`: standing on the palm. `hangs`: drawn over the sleeve and below the hand. */
export interface Held { at: [number, number]; draw: string; open?: boolean }
export const HOLD: Record<string, Held> = {
  wheat: { at: [196, 222], draw: L('M196 214Q190 184 180 166M196 214Q194 184 194 158M197 214Q200 184 210 164M195 232Q188 250 184 266M197 232V270M199 232Q206 250 210 264', C.thatchD, 4) + ear(179, 166, -18) + ear(194, 158, 0) + ear(211, 164, 18) + p('M187 200h19v8h-19z', C.red, 2.4) },
  purse: { at: [198, 194], draw: p('M186 186l-6 -14l11 5l6 -9l7 9l11 -5l-5 14z', '#8a5a34') + p('M186 204Q162 232 180 254Q198 264 217 254Q234 232 210 204z', '#8a5a34') + O(198, 234, 11, C.gold, 2.6) + O(198, 234, 6.5, 'none', 1.8) },
  axe: { at: [196, 222], draw: pole(196, 78) + p('M199 88Q216 88 230 72Q240 96 230 122Q216 108 199 108z', '#c4ccd6') + lit('M226 80Q234 97 226 114Q231 97 226 80z', 0.8) + p('M188 84h14v28h-14z', '#8f96a4', 2.8) },
  honey: { at: [196, 226], draw: pole(196, 150, C.woodL, 7) + p('M188 150Q186 166 190 174Q195 178 197 166Q200 170 202 162Q205 156 203 150z', C.gold, 2.4) + [[118, 8], [126, 12], [134, 13.5], [142, 12.5], [150, 9]].map(([y, r]) => E(196, y, r, 5, C.wood, 2.8)).join('') + g('loc-buzz', bee(222, 104) + bee(214, 176)) },
  tankard: { at: [176, 214], draw: cord('M194 190Q172 190 172 212Q172 234 195 234', C.wood, 6) + p('M192 178H234L231 244Q212 250 195 244z', C.wood) + L('M193 194Q213 200 233 194M195 230Q213 236 231 230', C.slate, 5) + p('M188 182Q182 168 196 166Q202 154 214 161Q228 154 232 166Q242 172 236 184Q226 192 220 184Q214 200 207 186Q198 192 188 182z', '#fffaf0') },
  ember: { at: [196, 226], draw: shine(196, 134, 32) + pole(196, 150, '#6b5344', 8) + p('M189 168V148Q196 142 203 148V168z', '#33241c', 2.8) + g('loc-flame', p('M196 156Q178 148 184 128Q188 136 192 132Q190 114 202 102Q202 118 210 126Q216 146 206 154Q201 158 196 156z', C.fire, 2.6) + `<path d="M196 152Q188 146 192 136Q200 132 200 124Q207 140 202 149z" fill="${C.glow}"/>`) },
  oar: { at: [196, 222], draw: pole(196, 76) + p('M196 92Q180 88 181 50Q184 20 196 16Q208 20 211 50Q212 88 196 92z', C.woodL) + L('M196 26V84', INK, 2, 'opacity=".45"') },
  sickle: { at: [196, 224], draw: p('M192 202Q188 184 204 174Q222 160 214 138Q206 122 184 118Q210 106 226 124Q242 150 220 174Q206 184 202 202z', '#c4ccd6') + p('M190 200h14v48q-7 5 -14 0z', C.woodD, 2.8) },
  eel: { at: [196, 212], draw: cord('M176 262Q208 254 200 226Q192 198 206 178Q220 160 208 142', '#5c6a48', 13) + p('M198 148Q193 126 208 118Q223 121 221 137Q217 150 207 151z', '#5c6a48') + O(212, 131, 3, C.glow, 1.6) + L('M204 142q5 2 9 -1', INK, 2) },
  cane: { at: [188, 214], draw: p('M172 206Q170 198 180 198H200Q210 200 210 212V274H201V216Q200 209 194 209H180Q173 210 172 206z', C.woodD) },
  lantern: { at: [192, 230], draw: shine(220, 128, 30) + pole(192, 82, C.woodD, 8) + cord('M192 92H220V104', '#4a4148', 2) + p('M205 118L220 105L235 118z', C.dark, 2.8) + p('M207 118h26v32h-26z', C.glow, 2.8) + g('loc-flame', p('M220 146Q211 138 220 124Q229 138 220 146z', C.fire, 2)) + L('M213 118v32M227 118v32', INK, 2.4) + p('M203 150h34v7h-34z', C.dark, 2.8) },
  frogrod: { at: [198, 226], draw: pole(198, 116, C.gold, 7) + O(198, 106, 16, C.leaf, W) + O(190, 91, 7, C.leaf, 2.6) + O(206, 91, 7, C.leaf, 2.6) + O(190, 91, 3, INK, 0) + O(206, 91, 3, INK, 0) + L('M188 109Q198 116 208 109', INK, 2.6) + p('M188 122h20v7h-20z', C.goldD, 2.4) },
  crook: { at: [196, 224], draw: cord('M196 276V120Q196 92 214 92Q230 93 229 108Q228 118 219 117', C.wood, 6) },
  staff: { at: [196, 224], draw: shine(200, 92, 27, '#8fe8b8') + cord('M196 276Q200 200 196 116Q184 104 186 86M196 118Q212 106 214 84', C.woodD, 6) + p('M200 74L209 88L200 106L191 88z', '#8fe8b8', 2.6) + L('M191 88H209', INK, 1.6) },
  bowl: { at: [196, 234], open: true, draw: p('M170 198H222Q221 228 196 230Q171 228 170 198z', C.wood) + E(196, 198, 26, 6, '#8fd0dc', 2.8) },
  needles: { at: [196, 240], open: true, draw: cord('M180 214L220 150M212 214L172 150', '#c4ccd6', 3) + O(221, 148, 5, C.gold, 2.2) + O(171, 148, 5, C.gold, 2.2) + O(196, 208, 26, C.red, W) + L('M174 196Q196 186 218 198M171 210Q196 198 221 212M184 186Q208 204 210 230M200 183Q180 204 184 231', INK, 2, 'opacity=".5"') },
  hammer: { at: [198, 226], draw: pole(198, 130) + p('M174 98Q198 92 224 98V132Q198 138 174 132z', C.stone) + dim('M206 95Q216 96 223 98V131Q216 134 206 135z', 0.2) + L('M182 108h9M192 122h8', INK, 2, 'opacity=".45"') },
  bucket: { at: [198, 180], draw: cord('M174 212Q176 184 198 178Q220 184 222 212', '#8f96a4', 1.6) + p('M172 212H224L217 258Q198 264 179 258z', C.wood) + E(198, 212, 26, 6.5, C.dark, W) + L('M175 226Q198 233 221 226M178 246Q198 253 218 246', C.slate, 4) },
  spear: { at: [196, 226], draw: pole(196, 62) + p('M196 14L210 48L196 66L182 48z', '#c4ccd6') + L('M196 22V58', INK, 2) + p('M187 66h18v9h-18z', C.red, 2.4) },
  bent: { at: [196, 226], draw: cord('M196 276V150Q196 118 214 100', C.wood, 6) + p('M206 98L234 72L224 108L214 110z', '#c4ccd6') },
  pick: { at: [204, 226], draw: pole(204, 88) + p('M174 114Q186 92 204 92Q223 92 236 114Q222 105 204 106Q187 105 174 114z', '#8f96a4') + p('M198 88h12v22h-12z', '#6d7480', 2.8) },
  candle: { at: [198, 240], draw: shine(198, 152, 28) + p('M194 218h8v36h-8z', C.goldD, 2.6) + p('M188 216V176Q198 172 208 176V216z', '#fbf4df') + p('M188 178q3 14 6 3q4 16 7 2q4 9 7 -4Q198 170 188 178z', '#fff', 2.2) + g('loc-flame', p('M198 174Q187 162 198 138Q209 162 198 174z', C.fire, 2.4)) + E(198, 218, 25, 6.5, C.gold, W) },
  skull: { at: [198, 238], open: true, draw: p('M172 200Q168 164 198 162Q228 164 224 200Q222 210 214 212V228H182V212Q174 210 172 200z', C.bone) + E(187, 194, 7.5, 8.5, C.dark, 0) + E(209, 194, 7.5, 8.5, C.dark, 0) + p('M198 202l-4 7h8z', C.dark, 0) + L('M192 218v9M198 218v9M204 218v9', INK, 2.4) + p('M172 176l-4 -20l14 9l16 -15l16 15l14 -9l-4 20Q198 168 172 176z', C.gold, 2.6) },
  snowshoe: { at: [198, 226], draw: pole(198, 176, C.woodD, 9) + p('M198 188Q176 166 174 128Q174 92 198 86Q222 92 222 128Q220 166 198 188z', '#f3e6c8', 0) + L('M178 112L216 150M176 132L208 168M186 96L221 130M218 112L180 150M220 132L188 168M210 96L175 130', '#a98a5c', 2) + `<path d="M198 188Q176 166 174 128Q174 92 198 86Q222 92 222 128Q220 166 198 188z" fill="none" stroke="${INK}" stroke-width="10"/><path d="M198 188Q176 166 174 128Q174 92 198 86Q222 92 222 128Q220 166 198 188z" fill="none" stroke="${C.wood}" stroke-width="5"/>` + p('M176 122h44v9h-44z', C.woodD, 2.4) },
  rope: { at: [198, 178], draw: [[24, 34], [18, 30], [12, 26]].map(([a, b]) => `<ellipse cx="198" cy="${184 + b}" rx="${a}" ry="${b}" fill="none" stroke="${INK}" stroke-width="9"/><ellipse cx="198" cy="${184 + b}" rx="${a}" ry="${b}" fill="none" stroke="${C.woodL}" stroke-width="5"/>`).join('') + p('M187 192h22v14h-22z', C.woodL, 2.6) + L('M188 197h20M188 201h20', INK, 1.6) },
  spoon: { at: [198, 226], draw: pole(198, 140, C.woodL, 7) + p('M198 150Q180 144 181 120Q184 98 198 96Q212 98 215 120Q216 144 198 150z', C.woodL) + '<path d="M198 138Q188 134 189 118Q191 106 198 105Q205 106 207 118Q208 134 198 138z" fill="#c9603a"/>' + g('loc-steam', L('M190 90q-6 -9 0 -17t0 -17M206 90q-6 -9 0 -17t0 -17', '#fff', 5, 'opacity=".8"')) },
  gourd: { at: [196, 226], draw: pole(196, 92, C.woodD, 8) + p('M189 94Q190 82 196 82Q202 82 203 94z', C.woodD, 2.8) + cord('M196 116Q208 116 212 128', '#c9a27a', 1.4) + p('M212 126Q206 132 209 140Q198 148 202 162Q212 172 223 162Q227 148 216 140Q219 131 212 126z', '#d9a24a') },
  scroll: { at: [198, 222], draw: p('M182 176H214V262H182z', '#fbf1d4') + L('M189 190h18M189 200h18M189 244h12', INK, 2, 'opacity=".5"') + p('M178 170h40q5 6 0 12h-40q-5 -6 0 -12zM178 256h40q5 6 0 12h-40q-5 -6 0 -12z', '#ecd9a4', 2.8) },
  mirror: { at: [196, 238], draw: p('M190 206h12v52q-6 6 -12 0z', C.gold, 2.8) + O(196, 176, 34, C.gold, W) + O(196, 176, 26, '#cfe6ea', 2.6) + lit('M180 190Q174 170 190 158L196 160Q182 172 186 194z', 0.9) + lit('M194 198Q188 176 204 160L208 162Q196 178 200 199z', 0.7) },
  spell: { at: [196, 238], open: true, draw: shine(196, 192, 40, '#8fe8b8') + g('loc-flame', p('M196 226Q172 214 180 188Q185 197 190 192Q186 170 202 154Q202 174 212 184Q220 208 208 221Q203 227 196 226z', '#7fdcae', 2.6) + '<path d="M196 221Q187 212 192 200Q202 194 201 184Q210 202 204 216Q200 221 196 221z" fill="#e6fff2"/>') },
  shield: { at: [190, 238], open: true, draw: p('M146 178Q190 164 234 178Q240 240 190 274Q140 240 146 178z', C.red) + dim('M206 170Q222 172 233 178Q239 240 191 272Q212 232 206 170z', 0.2) + L('M190 186L206 235L164 205H216L174 235z', INK, 9) + L('M190 186L206 235L164 205H216L174 235z', C.gold, 5) },
  sword: { at: [196, 234], draw: p('M188 208V78L196 58L204 78V208z', '#d5dce4') + L('M196 74V206', INK, 1.8, 'opacity=".4"') + p('M190 216h12v40h-12z', C.woodD, 2.8) + p('M172 206h48v10h-48z', C.gold, 2.8) + O(196, 260, 8, C.gold, 2.8) },
  rose: { at: [196, 226], draw: cord('M196 262Q200 210 196 160', C.leafD, 4) + p('M197 196Q214 180 224 188Q218 204 198 204zM195 182Q180 168 170 176Q176 190 195 190z', C.leaf, 2.4) + O(196, 146, 21, C.red, W) + L('M196 146q7 -5 8 3q-2 9 -11 7q-10 -4 -6 -15q8 -10 20 -3', INK, 2.4) + L('M178 154Q186 166 200 164M213 140Q214 152 206 160', INK, 2, 'opacity=".5"') },
  favor: { at: [196, 186], draw: p('M186 184Q164 202 168 240Q180 232 188 248Q198 234 210 248Q214 232 228 234Q228 200 208 182z', '#fbf7ec') + L('M184 204Q180 220 183 236M200 202Q202 222 200 236M212 200Q218 214 217 230', INK, 2, 'opacity=".35"') },
  posy: { at: [196, 230], draw: L('M196 262Q194 220 180 184M196 262Q196 220 197 172M196 262Q200 220 214 186M190 262Q194 240 196 226M203 262Q199 240 197 226', C.leafD, 4) + ([[178, 176, '#e88fa8'], [214, 178, '#fbf4df'], [197, 158, C.gold]] as [number, number, string][]).map(([x, y, c]) => Array.from({ length: 6 }, (_, i) => O(x + Math.cos(i * 1.047) * 10, y + Math.sin(i * 1.047) * 10, 6.5, c, 2)).join('') + O(x, y, 6, C.thatchD, 2)).join('') },
  bone: { at: [196, 226], draw: O(188, 158, 10, C.bone, W) + O(205, 158, 10, C.bone, W) + O(188, 268, 10, C.bone, W) + O(205, 268, 10, C.bone, W) + p('M189 162h15v102h-15z', C.bone) + '<path d="M188 154h17v12h-17zM188 260h17v12h-17z" fill="#efe6cf"/>' },
  fork: { at: [196, 226], draw: pole(196, 132, '#c4ccd6', 7) + p('M176 84V118Q178 136 196 138Q214 136 216 118V84L209 92V114Q207 121 200 121V82L196 74L192 82V121Q185 121 183 114V92z', '#c4ccd6') },
  sheathed: { at: [196, 234], draw: p('M185 206V84H207V206z', C.blueD, 2.8) + L('M196 92V198', '#7fa0c4', 2, 'opacity=".6"') + p('M183 206h26v-14h-26zM183 96h26V82h-26z', C.gold, 2.6) + p('M185 84L196 58L207 84z', C.gold, 2.6) + p('M190 216h12v40h-12z', C.woodD, 2.8) + p('M172 206h48v10h-48z', C.gold, 2.8) + O(196, 260, 8, C.gold, 2.8) },
  // The scabbard, and nothing to put in it but the spoon.
  spooned: { at: [196, 236], draw: pole(196, 88, C.woodL, 7).replace('274V', '180V').replace('V274z', 'V180z') + E(196, 72, 13, 19, C.woodL, W) + E(196, 74, 7, 12, C.wood, 0) + p('M185 134H207V252L196 270L185 252z', C.blueD, 2.8) + p('M183 134h26v13h-26zM185 250H207L196 272z', C.gold, 2.6) },
  ladle: { at: [196, 226], draw: pole(196, 128, C.woodL, 7) + E(196, 112, 17, 25, C.woodL, W) + E(196, 114, 10, 17, C.wood, 0) },
  grail: { at: [196, 238], open: true, draw: p('M172 160H220Q222 194 202 200V214Q204 222 214 228V234H178V228Q188 222 190 214V200Q170 194 172 160z', C.gold) + dim('M206 160H220Q222 194 202 200V214Q204 222 214 228V234H200Q198 210 198 200Q208 186 206 160z', 0.18) + E(196, 160, 24, 5.500, '#8e2f2a', 2.6) + O(184, 180, 4, C.blue, 2) + O(196, 183, 4, C.red, 2) + O(208, 180, 4, C.leaf, 2) },
  boot: { at: [196, 238], open: true, draw: p('M180 168H210V206Q232 210 232 226V232H180z', '#7a5338') + p('M178 230h56v7h-56z', C.dark, 2.4) + p('M177 160h36v12h-36z', '#9a7450', 2.6) + L('M198 184h11M198 194h11M200 204l11 2', '#f1e6cc', 2.4) },
  rod: { at: [196, 226], draw: pole(196, 60, C.woodL, 7) + cord('M196 64Q192 30 214 22', C.woodL, 4) + L('M214 22Q226 90 220 150', INK, 1.8) + p('M212 156Q220 146 228 156Q236 170 226 182L232 192H210L216 182Q206 170 212 156z', '#8fa0aa', 2.6) + O(222, 162, 2, INK, 0) },
  bow: { at: [196, 226], draw: L('M184 96L184 268', '#f1e6cc', 2.4) + cord('M184 96Q214 150 200 184V270', C.wood, 7) + p('M191 206h17v40h-17z', C.redD, 2.4) },
  horn: { at: [196, 226], draw: p('M212 246Q186 250 178 224Q168 196 180 164L166 150Q190 136 214 152L202 168Q194 196 200 214Q206 226 216 228z', C.bone) + E(190, 150, 25, 9, '#7a5a3a', 2.8) + p('M176 200l24 -4l1 12l-22 4z', C.gold, 2.4) },
  club: { at: [196, 230], draw: p('M188 274V206Q170 160 176 116Q182 92 200 92Q220 94 222 120Q224 164 204 206V274z', C.woodD) + dim('M206 94Q220 98 222 120Q224 164 204 206V274H198Q200 200 208 150z', 0.2) + O(190, 126, 5, '#5a3a1e', 2) + O(206, 150, 4, '#5a3a1e', 2) + p('M176 116Q186 104 180 92Q196 82 208 92Q204 108 192 110z', C.leaf, 2.4) },
  marotte: { at: [196, 226], draw: pole(196, 150, C.gold, 7) + p('M172 146L184 134L196 148L208 134L220 146L210 158H182z', C.red, 2.6) + O(196, 118, 19, '#f7d8bd', W) + p('M176 114Q160 92 170 80Q186 86 192 98Q196 74 212 72Q226 88 216 114Q196 100 176 114z', C.leaf, 2.6) + O(170, 79, 4.500, C.gold, 2) + O(213, 71, 4.500, C.gold, 2) + O(190, 118, 2.200, INK, 0) + O(203, 118, 2.200, INK, 0) + L('M188 126q8 6 16 0', INK, 2.2) },
  lute: { at: [172, 236], draw: `<g transform="rotate(25 172 236)">${p('M166 206V104H180V206z', C.woodD, 2.8) + p('M162 104L158 72Q173 62 188 72L184 104z', C.woodD, 2.8) + O(156, 82, 4, C.bone, 2) + O(190, 82, 4, C.bone, 2) + p('M173 184Q214 202 212 244Q206 286 173 288Q140 286 134 244Q132 202 173 184z', C.woodL) + O(173, 236, 14, C.dark, 2.6) + L('M169 108V268M173 108V268M177 108V268', '#fbf4df', 1.5)}</g>` },
  sash: { at: [196, 186], draw: p('M186 184Q172 210 180 262L196 254L206 266Q202 216 208 184z', C.leaf) + L('M190 196Q184 224 190 252M202 196Q196 224 200 256', INK, 2, 'opacity=".4"') + L('M181 250l14 -8l11 10', C.gold, 3) },
  mask: { at: [198, 226], draw: pole(198, 150, C.dark, 7) + p('M168 116Q198 104 228 116Q232 142 214 148Q203 147 198 138Q193 147 182 148Q164 142 168 116z', '#f6ecd2') + E(184, 128, 7, 6, C.dark, 2.4) + E(212, 128, 7, 6, C.dark, 2.4) },
};

/** An arm, holding something. */
export const arm = (held: Held, col: string, skin: string) => g('loc-arm', sleeve(held.at[0], held.at[1], col) + (held.open ? palm(held.at[0], held.at[1], skin) + held.draw : held.draw + fist(held.at[0], held.at[1], skin)));
export interface Bust extends Face { hat?: string; hair?: string; /** Hair behind the head. */ back?: boolean; beard?: string; wear: Wear; a: string; b: string; holds?: string; extra?: string; mood?: number; big?: boolean; noseCol?: string; /** On a knight's chest. */ badge?: string }
export function draw(o: Bust) {
  const skin = o.skin ?? '#f3c6a2', locks = o.hair ? (o.hat && !o.hat.includes('#e88fa8') ? under(o.hair, o.hat.includes('opacity=".7"') ? 103 : 88) : o.hair) : '', held = o.holds ? HOLD[o.holds] : null;
  const inner = (o.back ? locks : '') + body(o.wear, o.a, o.b).replaceAll('SKIN', skin).replace('BADGE', o.badge ?? '') + face(o).replace('#ec9c7a', o.noseCol ?? '#ec9c7a') + (o.back ? '' : locks) + (o.beard ?? '') + mouth(o.mood ?? 0.6, o.beard ? 153 : 151, o.beard ? 10 : 12) + (o.hat ?? '') + (o.extra ?? '');
  return g('loc-body', o.big ? `<g transform="translate(-24 -30) scale(1.2)">${inner}</g>` : inner) + (held ? arm(held, o.a === '#f6f0e0' && o.wear === 'apron' ? '#e9e0cb' : o.a, skin) : '');
}
