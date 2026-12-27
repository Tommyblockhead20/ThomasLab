// The people on the road (the animals are in creatures.ts), King Arthur and Guinevere, and the Minion who might be wearing one of them.
import { arm, BADGE, beard, body, cord, draw, face, fist, fringe, g, hair, hat, HOLD, mirror, mouth, p, sleeve, under, W } from './bust';
import { CREATURES } from './creatures';
import { C, dim, E, G, INK, L, lit, O } from './ink';

const soot = '<g fill="#3a3230" opacity=".38"><ellipse cx="94" cy="136" rx="11" ry="6"/><ellipse cx="140" cy="142" rx="8" ry="4"/></g>';
const pale = '#f7d8bd', tan = '#d9a06f', brown = '#a56f48', deep = '#7d5236', ruddy = '#eeae8c', GREEN = '#a9b27a';
/** Merlin, looking out of the tree he is stuck in. */
const merlin = g('loc-body', p('M8 272Q38 232 30 150Q24 78 58 52Q88 34 120 34Q152 34 182 52Q216 78 210 150Q202 232 232 272z', C.woodD) + dim('M182 52Q216 78 210 150Q202 232 232 272H196Q192 120 182 52z', 0.24) + p('M48 272Q36 130 66 90Q92 62 120 62Q148 62 174 90Q204 130 192 272z', C.dark) + L('M36 110q8 14 4 34M30 196q8 14 0 34M206 116q-6 16 -2 30M208 192q-8 18 2 38', INK, 2.4, 'opacity=".55"') +
  G(12, 14, 0.9, p('M22 272Q26 204 84 188Q120 178 156 188Q214 204 218 272z', '#4d4a86') + face({ skin: pale, shape: 'long', nose: 'hook', old: true, brow: '#f6f3ea', browAt: -1 }) + under(hair.sides('#f6f3ea')) + beard.long('#f6f3ea') + mouth(0.6, 153, 10) + hat.wizard('#4d4a86')) +
  p('M8 272Q22 246 42 238Q120 262 198 238Q218 246 232 272z', C.woodD) + L('M34 252q14 8 26 8M92 262q20 4 34 1M168 260q18 -2 30 -10', INK, 2.4, 'opacity=".55"') + fist(66, 240, pale) + mirror(fist(66, 240, pale)) +
  p('M206 100Q222 84 236 92Q230 110 208 108zM30 172Q12 160 4 172Q12 186 31 182z', C.leaf, 2.6) + p('M33 247h10l1 14h-12z', '#fbf4df', 2.4) + p('M24 246Q24 232 38 231Q52 232 52 246Q38 251 24 246z', C.red, 2.6) + O(33, 239, 2.4, '#fbf4df', 0) + O(43, 238, 2.4, '#fbf4df', 0));
/** Sunglasses, slid down far enough to look at you over. */
const shades = L('M78 107L88 108M152 108L162 107M112 109Q120 103 128 109', INK, 4) + p('M87 103H114Q116 127 101 128Q85 127 87 103zM126 103H153Q155 127 139 128Q124 127 126 103z', '#2a2438', 2.8) + lit('M92 107H101L93 119Q91 113 92 107zM131 107H140L132 119Q130 113 131 107z', 0.55);
/** By name, as in shared/mordred-rules.ts. */
const PEOPLE: Record<string, string> = {
  'the miller': draw({ nose: 'big', brow: '#e8e0d0', hair: hair.sides('#e8e0d0'), hat: hat.cap('#f6f0e0'), beard: beard.tash('#f6f0e0'), wear: 'apron', a: '#8fa3b5', b: '#f6f0e0', holds: 'wheat' }),
  'Sir Kay': draw({ skin: ruddy, shape: 'square', nose: 'big', brow: '#6b3a22', browAt: -1, look: 1, hair: hair.crop('#7a4528'), beard: beard.tash('#7a4528'), wear: 'mail', a: '#8f96a4', b: C.red, badge: BADGE.keys, holds: 'purse', mood: -0.6 }),
  'Merlin': merlin,
  'the beekeeper': draw({ skin: pale, lashes: true, brow: '#b8862f', hair: hair.long('#e2b13c'), back: true, hat: hat.veil(), wear: 'apron', a: C.leaf, b: '#f6ecd2', holds: 'honey', mood: 1 }),
  'the innkeeper': draw({ skin: ruddy, nose: 'big', brow: '#6b4636', hair: hair.sides('#8a5a34'), beard: beard.tash('#8a5a34'), wear: 'apron', a: '#f1e6cc', b: '#9a4a34', holds: 'tankard', mood: 1 }),
  'the ferryman': draw({ skin: tan, shape: 'long', nose: 'hook', old: true, brow: '#aab0bb', look: -1, beard: beard.long('#aab0bb'), hat: hat.straw('#5f6b78', C.dark), wear: 'coat', a: C.blueD, b: '#8fa3b5', holds: 'oar', mood: 0 }),
  'the Lady of Shalott': draw({ skin: '#f9e2d0', shape: 'long', lashes: true, brow: '#a8562a', hair: hair.long('#c9682e'), back: true, extra: fringe('#c9682e') + hat.circlet(), wear: 'robe', a: '#f1ece0', b: '#7a9ec0', holds: 'mirror', mood: 0.2 }),
  'the village elder': draw({ skin: '#c98e62', old: true, brow: '#f1ece0', hair: hair.bun('#f1ece0'), wear: 'shawl', a: '#7b5a8a', b: '#c0633d', holds: 'cane', mood: 0.8 }),
  'Morgan le Fay': draw({ skin: '#efd3c0', shape: 'long', nose: 'long', lashes: true, cheeks: false, brow: '#1f1a26', browAt: -3, look: 1, hair: hair.long('#2a2333'), back: true, extra: fringe('#2a2333') + hat.circlet(C.slate, '#8fe8b8'), wear: 'robe', a: '#5d3f7a', b: '#332544', holds: 'spell', mood: 0.8 }),
  'the frog priest': draw({ skin: '#d8c194', shape: 'long', nose: 'long', cheeks: false, brow: '#4c6b32', browAt: 2, look: -1, hat: hat.frog(), wear: 'robe', a: C.leafD, b: C.gold, holds: 'frogrod', mood: 1 }),
  'the shepherd': draw({ skin: pale, lashes: true, freckles: true, brow: '#8a5a34', hair: hair.braids('#a8743f'), hat: hat.straw(), wear: 'tunic', a: '#8fa7c0', b: '#f6f0e0', holds: 'crook', mood: 1 }),
  'Sir Gawain': draw({ skin: tan, shape: 'square', brow: '#a8481f', hair: hair.long('#b8502a'), back: true, extra: fringe('#b8502a'), beard: beard.goatee('#b8502a'), wear: 'mail', a: '#8f96a4', b: '#e4d4b2', badge: BADGE.sash, holds: 'shield', mood: 0.4 }),
  'Dame Ragnelle': draw({ skin: GREEN, noseCol: '#8f9a5e', shape: 'square', nose: 'big', old: true, lashes: true, brow: '#4a3a2a', hair: hair.long('#7c7468'), back: true, extra: fringe('#7c7468') + hat.circlet(C.gold, C.red) + p('M104 153l4 -13l6 12zM136 153l-4 -13l-6 12z', '#fff8e4', 2.2) + O(150, 142, 4, '#7d8650', 2) + L('M151 138l2 -6', INK, 1.6), wear: 'shawl', a: '#8e2f4a', b: '#c9a24a', holds: 'posy', mood: 1 }),
  'the giant’s aunt': draw({ skin: ruddy, shape: 'square', nose: 'big', old: true, lashes: true, brow: '#8b8790', hair: hair.crop('#c9c4cf'), hat: hat.curlers(), wear: 'shawl', a: '#5f9187', b: '#e2b98a', holds: 'needles', big: true, mood: 1 }),
  'the stonecutter': draw({ skin: deep, lashes: true, brow: '#1f1715', hair: hair.long('#1f1715'), back: true, hat: hat.kerchief(C.blue), wear: 'apron', a: C.stoneD, b: '#7c5128', holds: 'hammer', extra: '<g fill="#fff" opacity=".3"><ellipse cx="93" cy="140" rx="9" ry="4"/><ellipse cx="149" cy="134" rx="7" ry="3"/></g>' }),
  'the well digger': draw({ skin: tan, shape: 'square', stubble: true, brow: '#5b3a22', hat: hat.kerchief(C.red), wear: 'tunic', a: '#e4d4b2', b: '#9a7a4a', holds: 'bucket', mood: -0.4 }),
  'Sir Percival': draw({ skin: pale, freckles: true, brow: '#b8862f', browAt: 3, look: 1, hair: p('M66 118Q58 46 120 42Q182 46 174 118L160 122Q162 104 158 94Q120 84 82 94Q78 104 80 122z', '#dcb04a') + L('M100 60Q92 74 92 88M120 54V84M140 60Q148 74 148 88', INK, 2, 'opacity=".35"'), wear: 'mail', a: '#8f96a4', b: C.blue, badge: BADGE.cup, holds: 'spear', mood: 0.2 }),
  'Sir Galahad': draw({ skin: pale, shape: 'long', lashes: true, brow: '#c9a24a', browAt: 1, hair: hair.long('#ecc968'), back: true, extra: fringe('#ecc968'), wear: 'mail', a: '#aab3bf', b: '#fbf7ec', badge: BADGE.redcross, holds: 'sword', mood: 1 }),
  'the relic seller': draw({ skin: pale, nose: 'big', brow: '#8b8790', browAt: 2, hair: hair.sides('#8b8790'), beard: beard.goatee('#8b8790'), hat: hat.feather(C.gold), wear: 'coat', a: '#8b3f4f', b: C.gold, holds: 'skull', mood: 1 }),
  'the trapper': draw({ skin: ruddy, shape: 'square', nose: 'big', brow: '#3a2a22', beard: beard.wild('#4a352a'), hat: hat.fur('#a58a6a'), wear: 'furs', a: '#6b4a34', b: '#cbb692', holds: 'snowshoe', mood: -0.3 }),
  'Sir Bedivere': draw({ skin: tan, shape: 'square', old: true, brow: '#6d6a72', browAt: 1, hair: hair.sides('#6d6a72'), beard: beard.short('#6d6a72'), hat: hat.helm(), wear: 'mail', a: '#8f96a4', b: C.blueD, badge: BADGE.bars, holds: 'ember', mood: 0 }),
  'Sir Lancelot': draw({ skin: tan, shape: 'square', brow: '#2f2320', browAt: -1, look: -1, hair: hair.long('#3a2a22'), back: true, extra: fringe('#3a2a22'), wear: 'mail', a: '#8f96a4', b: '#fbf7ec', badge: p('M99 190L111 197L152 262L151 272H141z', C.red, 2.6), holds: 'rose', stubble: true, mood: 0.6 }),
  'the pilgrim': draw({ skin: '#c98e62', shape: 'long', nose: 'long', old: true, brow: '#c9c4bb', beard: beard.short('#c9c4bb'), hat: hat.pilgrim(), wear: 'robe', a: '#7a6a5a', b: '#b59a7a', holds: 'gourd' }),
  'the troll': draw({ skin: '#8b9b8c', shape: 'square', nose: 'big', noseCol: '#76877a', old: true, cheeks: false, brow: '#4c5a3a', browAt: -1, hair: hair.crop('#6f8248'), wear: 'furs', a: '#5b4a40', b: '#8a7355', holds: 'club', big: true, mood: 0.6, extra: p('M102 154l3 -17l8 14zM138 154l-3 -17l-8 14z', '#fff8e4', 2.4) }),
  'Sir Tristan': draw({ skin: pale, shape: 'long', lashes: true, brow: '#4a2f22', look: 1, hat: hat.hood(C.leafD), wear: 'tunic', a: C.leafD, b: '#d9b25c', holds: 'bow', stubble: true, mood: 0.4, extra: p('M82 92Q92 70 120 66Q150 70 158 92Q140 88 128 78Q112 92 82 92z', '#6b4226', 2.6) }),
  'Lady Bertilak': draw({ skin: brown, shape: 'long', lashes: true, brow: '#1f1715', browAt: -1, look: 1, hair: hair.long('#2a1d18'), back: true, wear: 'robe', a: '#2f6b4a', b: C.gold, holds: 'sash', mood: 1, extra: fringe('#2a1d18') + hat.circlet(C.gold, C.leafL) }),
  'the Fisher King': draw({ skin: pale, shape: 'long', nose: 'long', old: true, brow: '#c9c4bb', browAt: 2, look: 1, hair: hair.long('#d8d2c6'), back: true, beard: beard.long('#d8d2c6'), wear: 'robe', a: '#8e3a44', b: '#efe6cf', holds: 'rod', mood: -0.6, extra: fringe('#d8d2c6') + p('M84 74L80 48L98 60L120 38L142 60L160 48L156 74Q120 58 84 74z', C.gold, 2.8) + O(120, 60, 3.6, C.blue, 2) }),
  'Sir Palamedes': draw({ skin: brown, shape: 'square', brow: '#1f1715', beard: beard.short('#1f1715'), hat: hat.turban('#e4d4b2'), wear: 'mail', a: '#8f96a4', b: '#fbf7ec', badge: [0, 1, 2, 3].flatMap((y) => [0, 1, 2, 3].filter((x) => (x + y) % 2).map((x) => p(`M${88 + x * 16} ${206 + y * 17}h16v17h-16z`, C.dark, 0))).join(''), holds: 'sword', mood: 0.3 }),
  'King Pellinore': draw({ skin: ruddy, nose: 'big', brow: '#efe9dc', browAt: 3, look: -1, hair: hair.sides('#efe9dc'), beard: beard.tash('#efe9dc'), hat: hat.helm('#9aa3ae'), wear: 'mail', a: '#8f96a4', b: '#7fa35a', badge: p('M106 252Q104 236 120 234Q136 236 134 252Q126 260 120 256Q114 260 106 252z', '#e3ad4f', 2.4) + O(103, 234, 5, '#e3ad4f', 2.2) + O(113, 223, 5, '#e3ad4f', 2.2) + O(127, 223, 5, '#e3ad4f', 2.2) + O(137, 234, 5, '#e3ad4f', 2.2), holds: 'horn', mood: 0.8 }),
  'Sir Dagonet': draw({ skin: tan, freckles: true, brow: '#3a2a22', browAt: -2, look: 1, hat: hat.jester(), wear: 'coat', a: C.leaf, b: C.red, holds: 'marotte', mood: 1.2 }),
  'Taliesin': draw({ skin: deep, shape: 'long', lashes: true, brow: '#1f1715', browAt: 1, hair: hair.sides('#1f1715'), hat: hat.feather(C.blue), wear: 'coat', a: '#8b3f4f', b: '#e4d4b2', holds: 'lute', mood: 1 }),
  'Alexis': draw({ skin: pale, shape: 'long', brow: '#5a3584', browAt: 2, look: 1, hair: hair.long('#7d4fb0'), back: true, hat: hat.witch('#2f2b3d', '#7fdcae'), wear: 'coat', a: '#3a3550', b: '#7fdcae', holds: 'broom', mood: 0.9, extra: shades }),
  'King Mark': draw({ skin: ruddy, shape: 'square', nose: 'big', brow: '#5b3a22', browAt: 2, look: -1, hair: hair.crop('#6b4a34'), beard: beard.short('#6b4a34'), hat: hat.crown(), wear: 'king', a: '#3f5f6e', b: C.gold, holds: 'horn', mood: -0.6 }),
  'the knocker': draw({ skin: tan, nose: 'big', old: true, brow: '#c9c4bb', beard: beard.wild('#c9c4bb'), hat: hat.kerchief('#8a5a34'), wear: 'tunic', a: '#6b5a4a', b: '#3f3a38', holds: 'hammer', mood: 0.8 }),
  'Sir Gareth': draw({ skin: pale, freckles: true, brow: '#a8743f', hair: hair.crop('#c08a4a'), wear: 'mail', a: '#8f96a4', b: '#f1e6cc', badge: BADGE.sash, holds: 'ladle', mood: 1 }),
  'the beacon keeper': draw({ skin: deep, old: true, brow: '#d8d2c6', beard: beard.short('#d8d2c6'), hat: hat.hood('#7a4a34'), wear: 'coat', a: '#7a4a34', b: '#d9a24a', holds: 'ember', mood: 0 }),
  'Queen Igraine': draw({ skin: pale, shape: 'long', old: true, lashes: true, brow: '#a8a2a0', browAt: -2, look: 1, hair: hair.long('#c9c4cf'), back: true, extra: fringe('#c9c4cf') + hat.circlet(C.gold, C.blue), wear: 'robe', a: '#4f6f8f', b: C.gold, holds: 'mirror', mood: 0.1 }),
  'Sir Ector': draw({ skin: ruddy, shape: 'square', nose: 'big', old: true, brow: '#d8d2c6', hair: hair.sides('#d8d2c6'), beard: beard.wild('#d8d2c6'), wear: 'mail', a: '#8f96a4', b: '#7a5a34', badge: BADGE.keys, holds: 'tankard', mood: 1 }),
  'Lunete': draw({ skin: brown, lashes: true, brow: '#2a1d18', browAt: -1, look: 1, hair: hair.braids('#2a1d18'), hat: hat.kerchief('#8fb8c0'), wear: 'robe', a: '#4f8f9a', b: '#e4d4b2', holds: 'bucket', mood: 0.8 }),
  'the pie maker': draw({ skin: ruddy, lashes: true, nose: 'big', brow: '#7a4528', hair: hair.bun('#a8562a'), wear: 'apron', a: '#fbf4e4', b: '#8b3f4f', holds: 'ladle', big: true, mood: 1.1 }),
  'Sir Pelleas': draw({ skin: tan, shape: 'long', lashes: true, brow: '#3a2a22', browAt: 3, look: -1, hair: hair.long('#4a352a'), back: true, extra: fringe('#4a352a'), wear: 'mail', a: '#8f96a4', b: '#7fa7a0', holds: 'posy', mood: 0.2 }),
  'Sir Balin': draw({ skin: pale, shape: 'square', stubble: true, brow: '#2f2320', browAt: -2, hair: hair.crop('#2f2320'), wear: 'mail', a: '#7f8694', b: '#4a4a5a', holds: 'sword', mood: -0.5 }),
  'the knife grinder': draw({ skin: tan, nose: 'hook', old: true, brow: '#6d6a72', hat: hat.cap('#6b5a4a'), beard: beard.goatee('#6d6a72'), wear: 'apron', a: '#8b8790', b: '#6b4226', holds: 'spear', mood: 0.6 }),
  'Sir Yvain': draw({ skin: deep, shape: 'square', brow: '#1f1715', hair: hair.long('#1f1715'), back: true, extra: fringe('#1f1715'), beard: beard.short('#1f1715'), wear: 'mail', a: '#8f96a4', b: '#e3ad4f', holds: 'shield', mood: 0.8 }),
  'Sir Dinadan': draw({ skin: ruddy, freckles: true, brow: '#c9682e', browAt: 2, look: 1, hair: hair.crop('#d9803a'), wear: 'mail', a: '#8f96a4', b: '#8fa35a', holds: 'wheat', mood: 0.7 }),
  'Dame Enid': draw({ skin: pale, lashes: true, brow: '#8a5a34', browAt: 2, hair: hair.braids('#d9a24a'), wear: 'robe', a: '#c0708a', b: '#f6ecd2', holds: 'rose', mood: 1.2 }),
  'the verger': draw({ skin: brown, shape: 'long', nose: 'long', old: true, cheeks: false, brow: '#e8e0d0', browAt: 1, hair: hair.sides('#e8e0d0'), wear: 'robe', a: '#3f5a3f', b: '#a9b27a', holds: 'cane', mood: 0.2 }),
  'the hermit': draw({ skin: tan, shape: 'long', nose: 'hook', old: true, brow: '#e8e0d0', browAt: -3, look: -1, beard: beard.wild('#e8e0d0'), hat: hat.hood('#8a7a5a'), wear: 'robe', a: '#8a7a5a', b: '#5b4a40', holds: 'crook', mood: -0.8 }),
  'the cook': draw({ skin: brown, nose: 'big', brow: '#1f1715', hat: hat.kerchief('#f6f0e0'), beard: beard.tash('#1f1715'), wear: 'apron', a: '#f1e6cc', b: '#b5763a', holds: 'ladle', big: true, mood: 0.6 }),
  'Sir Bors': draw({ skin: pale, shape: 'square', brow: '#8a6a4a', browAt: 2, hair: hair.sides('#8a6a4a'), beard: beard.tash('#8a6a4a'), wear: 'mail', a: '#9aa3ae', b: '#b9b2a4', badge: BADGE.redcross, holds: 'spear', mood: -0.1 }),
  'Dame Dindrane': draw({ skin: pale, freckles: true, lashes: true, brow: '#b8862f', browAt: -1, look: 1, hair: hair.crop('#dcb04a'), hat: hat.circlet(), wear: 'robe', a: '#5f7f9f', b: '#e4d4b2', holds: 'sash', mood: 0.4 }),
  'the Grail maiden': draw({ skin: deep, shape: 'long', lashes: true, brow: '#1f1715', hair: hair.bun('#1f1715'), wear: 'robe', a: '#f1ece0', b: C.gold, holds: 'ember', mood: 0.1 }),
  'Sir Lucan': draw({ skin: pale, shape: 'long', nose: 'long', old: true, cheeks: false, brow: '#4a4550', browAt: 2, hair: hair.sides('#4a4550'), wear: 'coat', a: '#2f3340', b: '#f6f0e0', holds: 'tankard', mood: -0.2 }),
  'the giant’s barber': draw({ skin: tan, shape: 'round', lashes: true, brow: '#5b3a22', hair: hair.bun('#7a4a6a'), beard: beard.tash('#7a4a6a'), wear: 'apron', a: '#f6f0e0', b: C.red, holds: 'mirror', mood: 1 }),
  'Sir Agravain': draw({ skin: pale, shape: 'long', nose: 'hook', brow: '#6b2f1f', browAt: -2, look: 1, hair: hair.crop('#8a3f24'), beard: beard.goatee('#8a3f24'), wear: 'mail', a: '#7f8694', b: '#6a3f5a', holds: 'horn', mood: 0.9 }),
  'the blacksmith': draw({ skin: brown, shape: 'square', lashes: true, brow: '#2a1d18', hair: hair.crop('#2a1d18'), hat: hat.kerchief(C.red), wear: 'apron', a: '#5b4a40', b: '#8a5a34', holds: 'hammer', big: true, mood: 0.3, extra: soot }),
  'the flag bearer': draw({ skin: ruddy, freckles: true, brow: '#8a5a34', browAt: 3, look: -1, hat: hat.helm(), wear: 'mail', a: '#8f96a4', b: C.red, holds: 'spear', mood: -0.4 }),
};

const card = (inner: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 272">${inner}</svg>`;
/** Anybody on the road, by name. */
export const localArt = (name: string) => card(PEOPLE[name] ?? CREATURES[name] ?? '');

const throne = p('M30 272V84Q28 46 62 44Q76 4 120 0Q164 4 178 44Q212 46 210 84V272z', C.gold) + dim('M178 44Q212 46 210 84V272H190V90Q190 62 178 44z', 0.2) + p('M46 272V92Q46 62 74 60Q86 22 120 18Q154 22 166 60Q194 62 194 92V272z', C.red) + L('M46 128l28 26M194 128l-28 26M46 190l28 26M194 190l-28 26', INK, 2.4, 'opacity=".3"') + O(30, 80, 9, C.gold, 2.8) + O(210, 80, 9, C.gold, 2.8) + O(120, 4, 9, C.blue, 2.8);
const kitchenChair = cord('M40 84H200M40 142H200M40 200H200', C.wood, 13) + cord('M40 272V52M200 272V52', C.woodD, 11) + O(40, 50, 8, C.wood, W) + O(200, 50, 8, C.wood, W);
/** The king, with whichever treasures are home (in the order of TREASURE_ART) and making do for the rest. */
export function arthurArt(home: boolean[]) {
  const [sword, grail, crown, scabbard, seat] = home, red = '#8e2f2a', skin = '#f3c6a2';
  return card((seat ? throne : kitchenChair) + draw({ skin, shape: 'square', nose: 'long', brow: '#8a4f24', hair: hair.long('#b8743a'), back: true, beard: beard.short('#b8743a'), wear: 'king', a: red, b: C.gold, holds: sword ? (scabbard ? 'sheathed' : 'sword') : scabbard ? 'spooned' : 'ladle', mood: 0.1 + home.filter(Boolean).length * 0.35, extra: fringe('#b8743a') + (crown ? hat.crown() : hat.saucepan()) }) +
    mirror(arm(HOLD[grail ? 'grail' : 'boot'], red, skin)));
}
/** The queen, waving them off. */
export const GUINEVERE = card(draw({ skin: tan, lashes: true, brow: '#5b3a22', hair: hair.braids('#6b4226'), wear: 'king', a: C.leafD, b: C.gold, holds: 'favor', mood: 0.8, extra: p('M88 78L85 54L101 66L112 46L120 62L128 46L139 66L155 54L152 78Q120 66 88 78z', C.gold, 2.8) + O(120, 66, 3.6, C.red, 2) }));

/** What was under the costume. */
const minion = (g('loc-body', p('M22 272Q26 204 84 188Q120 178 156 188Q214 204 218 272z', '#3b2a4a') + dim('M158 189Q212 206 217 271H178Q186 226 158 189z', 0.3) + p('M52 200Q34 40 120 20Q206 40 188 200Q176 214 160 196H80Q64 214 52 200z', '#432d58') + p('M80 104L22 86L64 132zM160 104L218 86L176 132z', '#9fb56a') + p('M72 112Q70 60 120 58Q170 60 168 112Q168 148 120 182Q72 148 72 112z', '#a9c072') + dim('M146 66Q168 78 167 112Q166 146 126 177Q152 140 150 108Q152 84 146 66z', 0.18) +
  g('loc-lids', p('M84 108Q98 96 112 116Q98 126 84 108zM156 108Q142 96 128 116Q142 126 156 108z', C.glow, 2.8) + E(101, 111, 3, 7, INK, 0) + E(139, 111, 3, 7, INK, 0)) + L('M82 97L111 106M158 97L129 106', INK, 6) + L('M118 118Q106 136 113 141Q121 144 126 136', INK, 2.8) +
  g('loc-shut', p('M88 146Q120 160 152 146Q146 166 120 168Q94 166 88 146z', '#fff8e4', 2.8) + L('M99 151v12M109 154v12M120 155v13M131 154v12M141 151v12', INK, 2)) + g('loc-mouth', p('M86 142Q120 160 154 142Q148 174 120 176Q92 174 86 142z', '#4a1a2a') + p('M94 146l6 10l7 -7l7 9l6 -8l7 8l7 -9l6 7l6 -10Q120 158 94 146z', '#fff8e4', 2), 'style="transform-origin:120px 156px"') +
  p('M46 204Q30 36 120 18Q210 36 194 204Q180 206 166 188Q182 92 120 66Q58 92 74 188Q60 206 46 204z', '#54396b') + dim('M134 21Q210 42 194 204Q184 205 176 197Q190 84 134 21z', 0.24) + O(120, 206, 11, C.gold, W) + L('M114 206q3 -6 6 0t6 0', INK, 2.4)) +
  g('loc-arm', sleeve(198, 226, '#54396b') + HOLD.mask.draw + fist(198, 226, '#a9c072')));
export const MINION = card(minion);
/** The one who comes to gloat, in Arthur's crown if they got it. */
export const gloating = (crowned: boolean) => card(minion + (crowned ? `<g class="loc-body"><g transform="translate(-4 -46)">${hat.crown()}</g></g>` : ''));
