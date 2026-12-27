// The eleven knights, in the order of ALIASES (shared/mordred-rules.ts), and what they are out looking for. A true knight and a Minion in
// borrowed armor look exactly the same, so nothing in here may depend on whose side anybody is on.
// A knight stands on (0, 0), about 110 tall and 80 wide, shield on the left and weapon on the right.
import { C, dim, E, G, INK, L, lit, O, P } from './ink';

const steel = '#c4ccd6', steelD = '#97a1af', cream = '#f8efd8', W = 2.4;
const cord = (d: string, col: string, w: number) => L(d, INK, w + 3.4) + L(d, col, w);
const TABARD = 'M-19 -13Q-24 -40 -14 -50H14Q24 -40 19 -13Q0 -6 -19 -13z';
let clips = 0;
/** Something drawn on cloth or on a shield, kept inside its edge. */
const inside = (shape: string, inner: string) => { const id = `kn${clips++}`; return `<clipPath id="${id}"><path d="${shape}"/></clipPath><g clip-path="url(#${id})">${inner}</g>`; };

const KITE = 'M-36 -42Q-22 -47 -8 -42V-26Q-9 -11 -22 -4Q-35 -11 -36 -26z', ROUND = 'M-37 -25a15 15 0 1 1 30 0a15 15 0 1 1 -30 0z', SQUARE = 'M-36 -42H-8V-10Q-22 -4 -36 -10z';
const shield = (shape: string, col: string, emblem: string, rim: string = C.gold) => P(shape, col, W) + inside(shape, emblem) + `<path d="${shape}" fill="none" stroke="${rim}" stroke-width="4.500"/>` + P(shape, 'none', W);
const glove = P('M16 -32Q16 -36 21 -36H26Q31 -35 31 -30V-26Q30 -21 25 -21H20Q15 -22 16 -28z', steel, W) + L('M17 -29H25M17 -25H25', INK, 1.4);

type Helm = 'bucket' | 'visor' | 'open' | 'dome';
/** Two eyes in the dark, or a face if there is one to see. */
function helm(kind: Helm, metal: string, lady: boolean, skin = '#f0c49e') {
  const eyes = (y: number) => E(-8, y, 5, 6, '#fff', 1.8) + E(8, y, 5, 6, '#fff', 1.8) + O(-7, y + 1, 2.8, INK, 0) + O(9, y + 1, 2.8, INK, 0) + O(-6, y, 0.9, '#fff', 0) + O(10, y, 0.9, '#fff', 0) + (lady ? L(`M-13 ${y - 4}l-4 -2M13 ${y - 4}l4 -2`, INK, 1.8) : '');
  if (kind === 'bucket') return P('M-23 -50Q-25 -78 -21 -91Q0 -97 21 -91Q25 -78 23 -50Q0 -42 -23 -50z', metal, W) + dim('M10 -93.500L20 -90Q24 -78 22 -51Q16 -48 9 -47Q15 -70 10 -93.500z', 0.18) + P('M-19 -78Q0 -82 19 -78V-65Q0 -68 -19 -65z', '#2b2028', W) + eyes(-72) + L('M0 -64V-48', INK, 2) + L('M-14 -57v4M-8 -56v4M8 -56v4M14 -57v4', INK, 2);
  if (kind === 'visor') return P('M-23 -50Q-27 -92 0 -95Q27 -92 23 -50Q0 -42 -23 -50z', metal, W) + dim('M9 -93Q26 -86 22 -51Q16 -48 9 -47Q17 -72 9 -93z', 0.18) + P('M-20 -80Q0 -86 20 -80V-66Q0 -69 -20 -66z', '#2b2028', W) + eyes(-74) + P('M-23 -66Q0 -70 23 -66L20 -52Q8 -44 0 -44Q-8 -44 -20 -52z', metal, W) + L('M-13 -60l4 6M-6 -60l2 7M6 -60l-2 7M13 -60l-4 6', INK, 1.8) + O(-22, -70, 3, C.gold, 1.6) + O(22, -70, 3, C.gold, 1.6);
  const cap = kind === 'dome' ? 'M-24 -68Q-26 -96 0 -98Q26 -96 24 -68L23 -50H16V-66Q0 -76 -16 -66V-50H-23z' : 'M-23 -70Q-25 -93 0 -95Q25 -93 23 -70L24 -52L15 -50V-66Q0 -80 -15 -66V-50L-24 -52z';
  return P('M-19 -78Q0 -88 19 -78V-58Q12 -45 0 -45Q-12 -45 -19 -58z', skin, W) + eyes(-66) + L('M-3 -58q3 2 6 0', INK, 1.6) + L('M-5 -52q5 3.500 10 0', INK, 1.8) + P(cap, metal, W) + dim('M9 -94Q24 -90 22 -69L23 -53L17 -51V-66Q15 -72 12 -73Q15 -84 9 -94z', 0.18) + lit('M-19 -76Q-19 -90 -6 -92Q-13 -86 -14 -74z', 0.5);
}

interface Look { cloth: string; pattern?: string; helm: string; /** Behind all of them. */ behind?: string; /** Behind the helmet. */ back?: string; crest?: string; shield: string; arm: string; belt?: string; /** How broad they are. */ wide?: number; tall?: number }
function knight(k: Look) {
  const legs = P('M-15 -2V-16H-3V-2Q-3 1 -6 1H-15Q-19 1 -18 -2z', steelD, W) + P('M15 -2V-16H3V-2Q3 1 6 1H15Q19 1 18 -2z', steelD, W);
  const wide = k.wide ?? 1, tall = k.tall ?? 1, size = (inner: string) => `<g transform="scale(${wide} ${tall})">${inner}</g>`, side = (wide - 1) * 20;
  const body = legs + P('M14 -46Q32 -46 34 -31L25 -27Q20 -36 12 -38z', steel, W) + P(TABARD, k.cloth, W) + inside(TABARD, k.pattern ?? '') + P(TABARD, 'none', W) + cord('M-19 -24Q0 -17 19 -24', k.belt ?? C.woodD, 2.4) + P('M-4 -23h8v7h-8z', C.gold, 1.6), head = k.helm + (k.crest ?? '');
  // The shield and the weapon keep their shape however broad whoever is holding them is.
  return { all: size((k.behind ?? '') + (k.back ?? '') + body + head) + G(-side, 0, 1, k.shield) + G(side + 8, 0, 1, k.arm + glove), head: size((k.back ?? '') + head) };
}
const sword = P('M20 -36V-86L23.500 -94L27 -86V-36z', '#e8eef3', W) + L('M23.500 -86V-40', steelD, 1.4) + P('M13 -40H34V-34H13z', C.gold, W) + P('M21 -21h5v7h-5z', C.goldD, 1.8);
const haft = (top: number) => P(`M21 -4V${top}h5V-4z`, C.wood, 2);
const braid = (col: string) => '<g transform="scale(-1 1)">' + P('M20 -56Q34 -56 32 -44Q38 -38 32 -32Q36 -24 30 -18L24 -22Q28 -30 24 -34Q28 -42 22 -46z', col, W) + '</g>';
const cape = (col: string) => P('M-15 -48Q-34 -30 -30 -4Q-14 2 0 0Q14 2 30 -4Q34 -30 15 -48z', col, W) + dim('M15 -48Q34 -30 30 -4Q22 -1 16 0Q26 -24 15 -48z', 0.2);

/** Sir Loin, Lady Bug, Sir Render, Dame Judgment, Sir Cumference, Lady Luck, Sir Prise, Lady Fingers, Sir Vival, Sir Fing, Sir Tainty. */
const KNIGHTS: { all: string; head: string }[] = [
  // Sir Loin: broad, horned and never without his cleaver
  knight({ wide: 1.12, cloth: '#c8463a', pattern: P('M-30 -60H0V-28H-30zM0 -28H30V0H0z', cream, 0), helm: helm('bucket', steel, false), crest: P('M-20 -86Q-40 -84 -42 -104Q-34 -96 -18 -96zM20 -86Q40 -84 42 -104Q34 -96 18 -96z', C.bone, W),
    shield: shield(KITE, cream, P('M-32 -32Q-30 -41 -20 -39Q-10 -38 -12 -27Q-13 -14 -22 -13Q-32 -16 -32 -32z', '#c8463a', 1.8) + L('M-29 -34H-16M-22 -34V-19', cream, 3.4)), arm: haft(-44) + P('M20 -78H42V-46Q32 -42 20 -46z', '#dfe6ec', W) + O(37, -73, 2, INK, 0) + L('M23 -50H40', '#fff', 2) }),
  // Lady Bug: spots all over, and feelers
  knight({ cloth: '#e0524e', pattern: L('M0 -52V0', INK, 2.4) + [[-10, -40], [10, -42], [-12, -28], [11, -30], [-6, -14], [8, -15]].map(([x, y]) => O(x, y, 3.4, INK, 0)).join(''), helm: helm('dome', '#3c3540', true, '#a9714a'), crest: L('M-8 -97Q-12 -108 -20 -108M8 -97Q12 -108 20 -108', INK, 2.6) + O(-21, -108, 3.4, '#e0524e', 1.8) + O(21, -108, 3.4, '#e0524e', 1.8), behind: cape('#3c3540'),
    shield: shield(ROUND, '#e0524e', L('M-22 -42V-8M-40 -34Q-22 -28 -4 -34', INK, 2.6) + [[-29, -24], [-15, -24], [-27, -15], [-17, -15]].map(([x, y]) => O(x, y, 2.8, INK, 0)).join(''), '#3c3540'), arm: sword }),
  // Sir Render: gives up at the first sign of trouble
  knight({ cloth: '#f4f1ea', pattern: L('M-30 -40L20 10M-20 -52L30 -2M-30 -26L4 8M-6 -56L34 -16', '#d3d7de', 4), helm: helm('visor', '#dfe4ea', false), crest: P('M0 -94Q-4 -108 -18 -106Q-32 -102 -32 -84Q-27 -92 -20 -92Q-10 -92 0 -94z', '#fff', W), belt: steelD,
    shield: shield(KITE, '#8fa3b5', L('M-28 -12V-38', INK, 2.4) + P('M-27 -38Q-20 -41 -12 -37V-26Q-20 -30 -27 -26z', '#fff', 1.8), '#e8ebf0'), arm: haft(-104) + P('M27 -104Q38 -110 50 -102V-82Q38 -90 27 -82z', '#fff', W) + O(23.5, -106, 3.4, C.gold, 1.8) }),
  // Dame Judgment: wings, scales and a gavel
  knight({ cloth: '#33456b', pattern: L('M0 -52V0', C.gold, 7), helm: helm('open', C.gold, true, '#e9b78e'), crest: P('M-22 -76Q-42 -80 -42 -102Q-34 -96 -30 -97Q-30 -90 -24 -90Q-24 -84 -20 -84zM22 -76Q42 -80 42 -102Q34 -96 30 -97Q30 -90 24 -90Q24 -84 20 -84z', '#fff', W), behind: braid('#4a3326'),
    shield: shield(SQUARE, cream, L('M-22 -39V-14M-31 -34H-13M-28 -13H-16', INK, 2.2) + L('M-31 -34l-3 9M-31 -34l3 9M-13 -34l-3 9M-13 -34l3 9', INK, 1.2) + P('M-35 -25h8q-1 4 -4 4q-3 0 -4 -4zM-17 -25h8q-1 4 -4 4q-3 0 -4 -4z', C.gold, 1.4), '#33456b'), arm: haft(-66) + P('M12 -78H35V-60H12z', C.wood, W) + L('M17 -77.500V-60.500M30 -77.500V-60.500', C.gold, 2.6) }),
  // Sir Cumference: the same all the way round
  knight({ wide: 1.24, tall: 0.94, cloth: '#ee8a2c', pattern: L('M-30 -42Q0 -34 30 -42M-30 -30Q0 -22 30 -30M-30 -14Q0 -6 30 -14', '#ffd38a', 5), helm: helm('dome', steel, false), crest: L('M0 -98V-103', INK, 3) + O(0, -106, 4.5, '#ee8a2c', W),
    shield: shield(ROUND, '#ffd38a', O(-22, -25, 9, 'none', 0, 'style="stroke:#ee8a2c;stroke-width:4"') + O(-22, -25, 2.6, '#c8463a', 0), '#ee8a2c'), arm: haft(-56) + [[27, -57], [32, -56], [35.500, -52.500]].map(([x, y]) => O(x, y, 2.6, 'none', 2)).join('') + P('M36.0 -51.0L38.9 -44.9L45.2 -47.2L42.9 -40.9L49.0 -38.0L42.9 -35.1L45.2 -28.8L38.9 -31.1L36.0 -25.0L33.1 -31.1L26.8 -28.8L29.1 -35.1L23.0 -38.0L29.1 -40.9L26.8 -47.2L33.1 -44.9z', steel, 1.8) + O(36, -38, 8, steelD, 2) }),
  // Lady Luck: a clover for every occasion
  knight({ cloth: '#3f9a57', pattern: L('M-34 -30L10 14M-24 -52L34 6', '#dff0c8', 6), helm: helm('open', steel, true), behind: braid('#c8562a'), crest: L('M0 -94Q2 -99 0 -103', C.leafD, 2.6) + [[-6, -106], [6, -106], [0, -112], [0, -102]].map(([x, y]) => O(x, y, 4.6, '#57b56c', 1.8)).join('') + O(0, -106, 2.4, '#57b56c', 0),
    shield: shield(KITE, '#dff0c8', L('M-22 -24Q-20 -15 -16 -12', C.leafD, 2.6) + [[-27, -29], [-17, -29], [-22, -34.500], [-22, -23.500]].map(([x, y]) => O(x, y, 5, '#3f9a57', 1.8)).join('') + O(-22, -29, 2.6, '#3f9a57', 0), '#3f9a57'), arm: sword }),
  // Sir Prise: gift-wrapped
  knight({ cloth: '#8f5cc2', pattern: L('M0 -54V0M-30 -34H30', C.gold, 6), helm: helm('bucket', steel, false), crest: P('M0 -94Q-10 -112 -20 -106Q-24 -96 0 -94zM0 -94Q10 -112 20 -106Q24 -96 0 -94z', C.gold, W) + P('M-1 -94L-10 -84L-5 -84L0 -90L5 -84L10 -84L1 -94z', C.gold, 1.6) + O(0, -95, 3.6, C.goldD, 1.8),
    shield: shield(SQUARE, '#c9a6e8', P('M-33 -30H-11V-13H-33z', C.red, 1.8) + P('M-35 -35H-9V-29H-35z', C.red, 1.8) + L('M-22 -35V-13', C.gold, 4) + L('M-22 -36q-7 -6 -6 0zM-22 -36q7 -6 6 0z', INK, 1.8), '#8f5cc2'), arm: sword }),
  // Lady Fingers: mostly cake
  knight({ cloth: '#f49ab8', pattern: P('M-30 -60H30V-36Q22 -26 14 -36Q7 -26 0 -36Q-7 -26 -14 -36Q-22 -26 -30 -36z', '#fff6ea', 1.6), helm: helm('dome', '#f3d9b8', true, '#7a4e35'), crest: P('M-17 -91Q-14 -101 0 -101Q14 -101 17 -91Q8 -96 0 -96Q-8 -96 -17 -91z', '#fff6ea', W) + L('M1 -106q2 -6 7 -7', C.leafD, 2) + O(0, -104, 5, C.red, W), behind: cape('#fff6ea'),
    shield: shield(ROUND, '#fbd5e0', P('M-32 -28H-12V-15H-32z', '#f3cf8f', 1.8) + L('M-31 -21.500H-13', '#f07f9f', 3) + P('M-33 -31Q-22 -35 -11 -31V-26q-3 4 -5 0q-3 5 -6 0q-3 4 -6 0q-3 4 -5 -1z', '#fff', 1.6) + O(-22, -35, 3, C.red, 1.4), '#f49ab8'), arm: haft(-76) + P('M13 -100V-84Q14 -74 23.500 -74Q33 -74 34 -84V-100H30V-86H26V-102H21V-86H17V-100z', '#e8eef3', W) }),
  // Sir Vival: has been out here for days
  knight({ cloth: '#7d8a4a', pattern: [['M-20 -48q12 -6 14 4q-8 10 -16 4z', '#5d6b38'], ['M4 -36q12 -8 16 2q-4 12 -14 6z', '#a3a565'], ['M-18 -22q10 -6 14 2q-4 10 -14 6z', '#a3a565'], ['M4 -16q10 -6 14 0q-4 10 -12 6z', '#5d6b38']].map(([d, c]) => P(d, c, 0)).join(''), helm: helm('open', '#8c9484', false, '#c98e62'), crest: L('M-12 -91Q-18 -100 -16 -108M6 -94Q10 -102 18 -105', C.woodD, 3) + [[-17, -108, -20], [-20, -99, -70], [18, -105, 50], [8, -103, -10], [-3, -97, 0]].map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})">${P('M0 4Q-6 -3 0 -11Q6 -3 0 4z', C.leaf, 1.8)}</g>`).join(''), behind: P('M-24 -52H24V-22Q0 -14 -24 -22z', '#8a5a34', W) + P('M-28 -60Q-30 -50 -26 -48H26Q30 -50 28 -60Q0 -66 -28 -60z', '#b59a5a', W),
    shield: shield(SQUARE, '#b59a5a', P('M-34 -14L-22 -36L-10 -14z', C.leafD, 1.8) + P('M-26 -14L-22 -26L-18 -14z', '#2b2028', 1.4), C.woodD), arm: haft(-70) + P('M26 -72Q36 -72 44 -80Q48 -66 43 -52Q35 -60 26 -60z', '#dfe6ec', W) }),
  // Sir Fing: waiting for the wave
  knight({ cloth: '#3aa0d8', pattern: L('M-32 -40q5 -6 10 0t10 0t10 0t10 0t10 0t10 0M-32 -14q5 -6 10 0t10 0t10 0t10 0t10 0t10 0', '#fff', 4), helm: helm('visor', '#bfe0ee', false), crest: P('M-8 -94Q-6 -112 14 -113Q24 -110 22 -100Q16 -106 11 -102Q10 -96 14 -91Q2 -96 -8 -94z', '#3aa0d8', W) + L('M-2 -96Q2 -106 13 -108', '#fff', 2.4),
    shield: P('M-22 -72Q-9 -60 -9 -32Q-9 -8 -22 0Q-35 -8 -35 -32Q-35 -60 -22 -72z', '#ffe9a8', W) + inside('M-22 -72Q-9 -60 -9 -32Q-9 -8 -22 0Q-35 -8 -35 -32Q-35 -60 -22 -72z', L('M-40 -46H-4M-40 -22H-4', '#ee6a4e', 6) + L('M-22 -74V2', '#3aa0d8', 3)) + P('M-22 -72Q-9 -60 -9 -32Q-9 -8 -22 0Q-35 -8 -35 -32Q-35 -60 -22 -72z', 'none', W), arm: haft(-74) + P('M11 -100L15 -92V-82Q17 -76 21 -75V-94L23.500 -104L26 -94V-75Q30 -76 32 -82V-92L36 -100L38 -80Q36 -69 26 -69H21Q11 -69 9 -80z', C.gold, W) }),
  // Sir Tainty: has never once been wrong
  knight({ tall: 1.04, cloth: '#2ba89a', pattern: P('M0 -60H30V0H0z', cream, 0), helm: helm('visor', steel, false), back: L('M-34 -82L32 -92', INK, 5) + L('M-34 -82L32 -92', C.woodL, 2.2) + P('M30 -99L45 -94L32 -85z', '#e8eef3', 2) + P('M-32 -82l-12 -5l3 6l-5 6l14 -2z', C.red, 1.8),
    shield: shield(ROUND, '#fff', O(-22, -25, 11.500, C.red, 0) + O(-22, -25, 8, '#fff', 0) + O(-22, -25, 4.500, C.red, 0), '#2ba89a'), arm: sword }),
];
const wrap = (inner: string, box: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${inner}</svg>`;
const uri = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
/** A knight's drawing on its own, standing on (0, 0). */
export const knightArt = (alias: number) => KNIGHTS[alias]?.all ?? '';
export const knightUri = KNIGHTS.map((k) => uri(wrap(k.all, '-60 -118 124 122')));
/** Just the helmet, for beside a name. */
export const helmetUri = KNIGHTS.map((k) => uri(wrap(k.head, '-34 -112 68 68')));

/** What Mordred has taken, in the order they are ridden for. Each about 100 tall round (0, 0). */
export const TREASURE_ART: string[] = [
  P('M-8 -58V22H8V-58L0 -72z', '#eef4f8', 3) + L('M0 -58V20', '#9fb4c2', 3) + lit('M-5 -56V20H-2V-60z', 0.9) + P('M-28 20Q-30 30 -22 30H22Q30 30 28 20Q14 24 0 22Q-14 24 -28 20z', C.gold, 3) + P('M-5 30H5V50H-5z', C.blueD, 3) + L('M-5 36L5 40M-5 43L5 47', C.gold, 2) + O(0, 56, 8, C.gold, 3) + O(0, 56, 3, C.red, 1.6) + O(0, 26, 4, C.red, 2),
  P('M-30 -46H30Q32 -4 8 4V22Q10 34 26 40V50H-26V40Q-10 34 -8 22V4Q-32 -4 -30 -46z', C.gold, 3) + dim('M12 -46H30Q32 -4 8 4V22Q10 34 26 40V50H8Q2 20 4 4Q20 -14 12 -46z', 0.18) + lit('M-24 -40Q-24 -12 -10 -4Q-18 -20 -17 -40z', 0.7) + E(0, -46, 30, 7, '#8e2f2a', 3) + L('M-29 -30Q0 -20 29 -30', C.goldD, 3) + [[-16, -18, C.blue], [0, -14, C.red], [16, -18, C.leaf]].map(([x, y, c]) => O(x as number, y as number, 5, c as string, 2.4)).join('') + O(0, 13, 9, C.gold, 3),
  P('M-40 34L-48 -24L-24 0L0 -42L24 0L48 -24L40 34Q0 46 -40 34z', C.gold, 3) + dim('M24 0L48 -24L40 34Q24 39 12 40Q22 20 24 0z', 0.18) + P('M-40 34L-42 20Q0 32 42 20L40 34Q0 46 -40 34z', C.goldD, 3) + O(-48, -26, 5, C.gold, 2.6) + O(0, -45, 6, C.gold, 2.6) + O(48, -26, 5, C.gold, 2.6) + O(0, 8, 7, C.red, 2.6) + O(-22, 12, 5, C.blue, 2.4) + O(22, 12, 5, C.blue, 2.4),
  L('M-10 -40Q-46 -30 -40 4Q-36 26 -10 14', INK, 9) + L('M-10 -40Q-46 -30 -40 4Q-36 26 -10 14', C.wood, 5) + P('M-13 -58H13V30L0 56L-13 30z', C.blueD, 3) + dim('M4 -58H13V30L0 56z', 0.2) + L('M0 -36V22', '#7fa0c4', 2.6) + L('M-7 -22L7 -12M7 -22L-7 -12M-7 0L7 10M7 0L-7 10', C.gold, 2.4) + P('M-16 -62H16V-42H-16zM-13 26H13V31L0 58L-13 31z', C.gold, 3) + O(0, -52, 4.5, C.red, 2.2),
  P('M-30 50V-36Q-28 -54 -16 -54Q-10 -70 0 -70Q10 -70 16 -54Q28 -54 30 -36V50z', C.gold, 3) + P('M-21 12V-32Q-20 -44 -11 -46Q-6 -58 0 -58Q6 -58 11 -46Q20 -44 21 -32V12z', C.red, 2.6) + P('M-34 12H34V26H-34z', C.red, 3) + P('M-36 24H36V34H30V54H22V34H-22V54H-30V34H-36z', C.gold, 3) + P('M-42 -8H-28V26H-36V2H-42zM42 -8H28V26H36V2H42z', C.gold, 3) + dim('M16 -54Q28 -54 30 -36V12H21V-32Q20 -44 11 -46z', 0.2) + O(0, -64, 5, C.blue, 2.4),
];
export const treasureUri = TREASURE_ART.map((t) => uri(wrap(t, '-56 -78 112 146')));
/** Mordred's mark, on every quest he spoils. */
export const sealUri = uri(wrap(P('M0 -52Q12 -44 24 -48Q30 -36 44 -34Q42 -20 52 -10Q42 0 46 14Q34 18 32 32Q18 30 10 42Q0 34 -10 42Q-18 30 -32 32Q-34 18 -46 14Q-42 0 -52 -10Q-42 -20 -44 -34Q-30 -36 -24 -48Q-12 -44 0 -52z', '#7a1f24', 3) + O(0, -5, 32, '#9c2c30', 2.4) + L('M-13 14Q-20 0 -4 -2Q14 -4 8 -16Q2 -26 -12 -20', INK, 11) + L('M-13 14Q-20 0 -4 -2Q14 -4 8 -16Q2 -26 -12 -20', '#a9c072', 6) + P('M-10 -26Q-22 -28 -24 -20Q-20 -12 -9 -14z', '#a9c072', 2.4) + O(-16, -21, 1.8, INK, 0) + L('M-24 -20l-6 -2M-24 -19l-5 3', '#ffd0c0', 1.8), '-56 -58 112 106'));
