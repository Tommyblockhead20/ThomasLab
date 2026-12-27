// The hosts' portraits: one drawing each, on a 100 × 100 card. Heads are big and shapes are bold because most of the time they are
// about as tall as a line of text on the TV. `.mouth`, `.lids` and `.sway` are what theme.css animates.
import type { ReactNode } from 'react';
import type { NarratorId } from '../narrators';

const INK = '#1d1626';
/** Two eyes that blink together. `look` moves the pupils; 0 is straight ahead. */
function Eyes({ x = 50, gap = 11, y = 46, r = 6.5, look = [0, 1], white = '#fff', dot = INK }: { x?: number; gap?: number; y?: number; r?: number; look?: [number, number]; white?: string; dot?: string }) {
  return (
    <g className="lids">
      {[x - gap, x + gap].map((cx) => (
        <g key={cx}>
          <ellipse cx={cx} cy={y} rx={r} ry={r * 1.12} fill={white} />
          <circle cx={cx + look[0]} cy={y + look[1]} r={r * 0.56} fill={dot} />
          <circle cx={cx + look[0] + r * 0.2} cy={y + look[1] - r * 0.22} r={r * 0.18} fill="#fff" />
        </g>
      ))}
    </g>
  );
}
const Mouth = ({ x = 50, y = 64, w = 9, h = 3.2, fill = '#6b1f2a' }: { x?: number; y?: number; w?: number; h?: number; fill?: string }) => (
  <g className="mouth"><ellipse cx={x} cy={y} rx={w} ry={h} fill={fill} /><ellipse cx={x} cy={y + h * 0.45} rx={w * 0.55} ry={h * 0.4} fill="#f08a86" /></g>
);
const line = (d: string, stroke: string, w = 3, extra: object = {}) => <path d={d} fill="none" stroke={stroke} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" {...extra} />;
const Shade = ({ id, from, to, flat }: { id: string; from: string; to: string; flat?: boolean }) => (
  <linearGradient id={`nf-${id}`} x1="0" y1="0" x2={flat ? '1' : '.35'} y2={flat ? '0' : '1'}><stop offset="0" stopColor={from} /><stop offset="1" stopColor={to} /></linearGradient>
);
const f = (id: string) => `url(#nf-${id})`;

const BACK: Record<NarratorId, [string, string]> = {
  rita: ['#ff9dbb', '#8a3f8f'], bob: ['#ffb545', '#c2461d'], king: ['#8d6bf0', '#33206e'], nora: ['#8fd0ff', '#3c5fae'], inka: ['#fff3d6', '#e8b98a'],
  link: ['#6d86a6', '#1b2433'], diddit: ['#c2545f', '#4a1020'], hush: ['#e9eef0', '#6f939c'], al: ['#f7c566', '#a8412f'], margo: ['#a9e3c0', '#2b7a78'], curt: ['#ff8db0', '#8f2560'], merle: ['#7d6be0', '#15234a'],
};

const DRAW: Record<NarratorId, (bare: boolean) => ReactNode> = {
  rita: () => (
    <>
      <defs><Shade id="rita" from="#fbfdff" to="#b9c6dd" /><Shade id="rita2" from="#ff6f91" to="#d43c6c" /></defs>
      <path d="M22 100 q3 -17 28 -17 t28 17z" fill={f('rita2')} /><circle cx="50" cy="92" r="4" fill="#ffe27a" />
      <rect x="42" y="74" width="16" height="12" rx="3" fill="#8593ad" />{line('M42 80 h16', '#64718c', 2)}
      <g className="sway">
        {line('M50 24 V12', '#8593ad', 3)}<circle className="glow" cx="50" cy="10" r="5" fill="#ffd84d" />
        <rect x="14" y="42" width="10" height="18" rx="5" fill="#ff6f91" /><rect x="76" y="42" width="10" height="18" rx="5" fill="#ff6f91" />
        <rect x="20" y="22" width="60" height="56" rx="22" fill={f('rita')} />
        <rect x="27" y="33" width="46" height="37" rx="15" fill="#27304a" />
        <Eyes y={47} r={6} white="#7ff0ff" dot="#0d3b52" />
        {line('M32 38 l-3 -3 M35 36 l-1 -4 M68 38 l3 -3 M65 36 l1 -4', '#7ff0ff', 1.8)}
        <Mouth y={61} w={8} h={2.6} fill="#ff6f91" />
        <circle cx="33" cy="58" r="3" fill="#ff6f91" opacity=".7" /><circle cx="67" cy="58" r="3" fill="#ff6f91" opacity=".7" />
        {/* the bow */}
        <path d="M66 26 q-13 -11 -13 1 t13 1z M66 26 q13 -11 13 1 t-13 1z" fill={f('rita2')} /><circle cx="66" cy="27" r="3.4" fill="#ffb3c6" />
      </g>
    </>
  ),
  bob: () => (
    <>
      <defs><Shade id="bob" from="#69c8d3" to="#2b7586" /></defs>
      <path d="M16 100 q4 -19 34 -19 t34 19z" fill="#27324a" /><path d="M41 82 L50 96 L59 82z" fill="#fff" /><path d="M47 85 h6 l2 15 h-10z" fill="#e63946" />
      <rect x="42" y="72" width="16" height="12" fill="#4c5b74" />
      <g className="sway">
        <path d="M24 26 h52 l6 12 v28 l-8 10 h-48 l-8 -10 v-28z" fill={f('bob')} />{line('M27 30 h46', '#b5eef4', 2.5)}
        <circle cx="26" cy="68" r="2" fill="#1c4f5c" /><circle cx="74" cy="68" r="2" fill="#1c4f5c" />
        <rect x="25" y="36" width="50" height="17" rx="8.5" fill="#152334" />
        <Eyes y={44.5} r={5.6} white="#ffdf6b" dot="#6b2b00" />
        <rect x="33" y="58" width="34" height="13" rx="4" fill="#152334" />
        <Mouth y={64.5} w={12} h={3} fill="#ff9f1c" />
        {/* the headset */}
        {line('M18 48 Q16 14 50 14 T82 48', '#1b1f2c', 5)}<rect x="11" y="42" width="12" height="20" rx="6" fill="#e63946" /><rect x="77" y="42" width="12" height="20" rx="6" fill="#e63946" />
        {line('M17 62 Q20 80 36 75', '#1b1f2c', 3)}<circle cx="38" cy="74.5" r="4.6" fill="#1b1f2c" />
      </g>
    </>
  ),
  king: (bare) => (
    <>
      <defs><Shade id="king" from="#ffd9b8" to="#e9a37c" /><Shade id="king2" from="#ffe98a" to="#eea31f" /><Shade id="king3" from="#d3344b" to="#7c1431" /></defs>
      <path d="M12 100 q4 -20 38 -20 t38 20z" fill={f('king3')} /><path d="M26 86 q24 -9 48 0 l4 9 q-28 -9 -56 0z" fill="#fff" />
      {[[29, 87], [36, 92.5], [64, 92.5], [71, 87]].map(([x, y]) => <path key={x} d={`M${x} ${y} l${x < 50 ? 1.5 : -1.5} 3.4`} stroke="#33283a" strokeWidth="2.4" strokeLinecap="round" />)}
      <g className="sway">
        <path d="M24 44 q-6 44 26 48 q32 -4 26 -48z" fill="#f4f1ea" /><path d="M31 74 q6 10 10 4 q4 12 9 4 q5 8 9 -4 q6 5 10 -4" fill="none" stroke="#cfc8bb" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="22" cy="48" r="5" fill="#e9a37c" /><circle cx="78" cy="48" r="5" fill="#e9a37c" />
        <path d="M25 46 q0 -28 25 -28 t25 28 q0 20 -25 22 q-25 -2 -25 -22z" fill={f('king')} />
        <Eyes y={43} r={5.8} look={bare ? [0, 2.4] : [0, 0.4]} />
        {bare ? line('M32 33 q5 -5 11 -4 M57 29 q6 -1 11 4', '#d9d3c6', 4) : line('M31 32 q7 -5 13 1 M56 33 q6 -6 13 -1', '#d9d3c6', 4)}
        <ellipse cx="50" cy="52" rx="6" ry="4.6" fill="#ec8671" />
        <Mouth y={67} w={7} h={3} />
        <path d="M50 58 q-6 -4 -13 0 q-6 4 -11 1 q3 9 13 7 q8 -1 11 -5 q3 4 11 5 q10 2 13 -7 q-5 3 -11 -1 q-7 -4 -13 0z" fill="#fff" />
        {/* underneath: two hairs, and the mark where it used to sit */}
        {bare && <>{line('M27 31 q23 -13 46 0', '#d98d68', 2)}{line('M49 19 q-3 -8 -8 -8 M52 19 q2 -9 8 -9', '#d9d3c6', 2.2)}</>}
        <g className={bare ? 'crown-gone' : undefined}><path d="M26 28 L21 6 L35 15 L50 2 L65 15 L79 6 L74 28 q-24 -7 -48 0z" fill={f('king2')} stroke="#b8720c" strokeWidth="1.4" strokeLinejoin="round" /><circle cx="50" cy="17" r="3.6" fill="#e63950" /><circle cx="36" cy="20" r="2.5" fill="#3fa7ff" /><circle cx="64" cy="20" r="2.5" fill="#3fa7ff" /><circle cx="50" cy="3.6" r="2.4" fill="#fff3c0" /></g>
      </g>
    </>
  ),
  nora: () => (
    <>
      <defs><Shade id="nora" from="#ffdcc4" to="#eba98d" /><Shade id="nora2" from="#fff3dc" to="#cdbfe0" /><Shade id="nora3" from="#f7efe1" to="#d8c6a8" flat /></defs>
      <path d="M18 100 q4 -18 32 -18 t32 18z" fill="#2f9e8f" />{[36, 43, 50, 57, 64].map((x, i) => <circle key={x} cx={x} cy={84 + 3 * Math.sin((i / 4) * Math.PI)} r="3.2" fill="#fff" />)}
      <g className="sway">
        <path d="M22 54 q-9 -36 28 -38 q37 2 28 38 q-2 12 -10 12 h-36 q-8 0 -10 -12z" fill={f('nora2')} />
        <path d="M28 47 q0 -22 22 -22 t22 22 q0 27 -22 30 q-22 -3 -22 -30z" fill={f('nora')} />
        {/* curlers */}
        {[[26, 27, -30], [50, 16, 0], [74, 27, 30], [20, 44, -75], [80, 44, 75]].map(([x, y, a]) => <g key={x} transform={`rotate(${a} ${x} ${y})`}><rect x={x - 10} y={y - 6} width="20" height="12" rx="6" fill="#ff7fa8" /><path d={`M${x - 4} ${y - 6} v12 M${x + 4} ${y - 6} v12`} stroke="#d94f80" strokeWidth="1.8" /></g>)}
        <Eyes y={46} r={7} gap={12} look={[2.6, 0.5]} />
        <path d="M26 41 q12 -8 23 1 v8 q-3 8 -12 8 t-12 -9z M74 41 q-12 -8 -23 1 v8 q3 8 12 8 t12 -9z" fill="none" stroke="#7b2cbf" strokeWidth="2.8" strokeLinejoin="round" />{line('M26 41 l-5 -4 M74 41 l5 -4', '#7b2cbf', 2.8)}
        <path d="M47 58 q3 5 6 0" fill="none" stroke="#d1836b" strokeWidth="2.4" strokeLinecap="round" />
        <Mouth y={68} w={7.5} h={3.2} fill="#b3123f" />
        <circle cx="36.5" cy="61.5" r="3.6" fill="#ff8a8a" opacity=".5" /><circle cx="63.5" cy="61.5" r="3.6" fill="#ff8a8a" opacity=".5" />
      </g>
      {/* her curtain, pulled back just enough */}
      <path d="M0 0 h17 q-7 48 1 100 h-18z" fill={f('nora3')} />{line('M6 0 q-2 50 1 100 M12 0 q-5 50 1 100', '#c3ad88', 1.6)}
    </>
  ),
  inka: () => (
    <>
      <defs><Shade id="inka" from="#4a78d6" to="#14204a" /><Shade id="inka2" from="#ff6b63" to="#c0263b" /></defs>
      <path d="M8 98 q6 -9 20 -7 q8 -6 22 -5 q16 -2 24 5 q14 -2 18 7z" fill="#14204a" />
      <g className="sway">
        <path d="M50 8 Q58 30 71 43 Q83 56 80 70 Q75 92 50 92 T20 70 Q17 56 29 43 Q42 30 50 8z" fill={f('inka')} />
        <path d="M31 52 q-6 8 -4 17" fill="none" stroke="#a9c6ff" strokeWidth="4.5" strokeLinecap="round" /><circle cx="30" cy="77" r="2.6" fill="#a9c6ff" />
        <Eyes y={58} r={7.5} gap={12} look={[0.8, 0.6]} />{line('M31 50 l-4 -3 M35 48 l-2 -4 M69 50 l4 -3 M65 48 l2 -4', '#0c1433', 2.2)}
        <Mouth y={76} w={8} h={3.4} fill="#0a1029" />
        <circle cx="32" cy="70" r="4" fill="#ff7fa8" opacity=".55" /><circle cx="68" cy="70" r="4" fill="#ff7fa8" opacity=".55" />
        <path d="M22 38 Q24 16 55 15 Q82 17 81 32 Q80 38 66 37 Q42 35 22 38z" fill={f('inka2')} />{line('M56 15 q-1 -5 3 -7', '#8e1a2c', 3.4)}{line('M27 36 q24 -5 48 -1', '#8e1a2c', 3)}
      </g>
      <g transform="rotate(24 86 74)"><rect x="83" y="50" width="6" height="34" rx="2" fill="#e8b04a" /><rect x="82.4" y="82" width="7.2" height="6" fill="#b9c2cf" /><path d="M82.4 88 h7.2 q-1 8 -3.6 11 q-3 -4 -3.6 -11z" fill="#14204a" /></g>
    </>
  ),
  link: () => (
    <>
      <defs><Shade id="link" from="#e8b48f" to="#a96a4c" /><Shade id="link2" from="#c9a36c" to="#7d5a32" /><Shade id="link3" from="#6a5a4a" to="#2d251f" /></defs>
      {[14, 34, 54, 74, 94].map((x) => <path key={x} d={`M${x} 0 l-10 34`} stroke="#cfe0f5" strokeWidth="1" opacity=".35" />)}
      <path d="M8 100 q4 -22 42 -22 t42 22z" fill={f('link2')} /><path d="M40 82 L50 98 L60 82z" fill="#f3efe6" /><path d="M47 86 h6 l1.5 14 h-9z" fill="#2c3e57" />
      <g className="sway">
        <path d="M28 40 h44 v24 q-4 20 -22 22 q-18 -2 -22 -22z" fill={f('link')} />
        <path d="M28 62 q4 22 22 24 q18 -2 22 -24 q-6 8 -13 5 h-18 q-7 3 -13 -5z" fill="#6b4636" opacity=".55" />
        <Eyes y={49} r={5.4} look={[-1.6, 0.8]} />
        {line('M33 42 l11 2 M67 42 l-11 2', '#2b1c14', 3.6)}
        <path d="M50 50 l-4 11 h7" fill="none" stroke="#7f4a33" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <Mouth y={72} w={7} h={2.6} />
        <path d="M27 31 Q27 8 41 10 Q50 15 59 10 Q73 8 73 31z" fill={f('link3')} /><path d="M27 25 q23 6 46 0 v8 q-23 5 -46 0z" fill="#12100f" />
        <path d="M8 36 Q24 28 50 30 T92 34 Q74 42 50 40 T8 36z" fill={f('link3')} />
      </g>
      {/* the collar is up, naturally */}
      <path d="M24 72 L12 92 L38 98 L40 86z M76 72 L88 92 L62 98 L60 86z" fill="#a47d49" stroke="#6a4b28" strokeWidth="1.4" strokeLinejoin="round" />
    </>
  ),
  diddit: () => (
    <>
      <defs><Shade id="did" from="#fbe0cf" to="#d9a78f" /><Shade id="did2" from="#33343f" to="#101118" /></defs>
      <path d="M12 100 q4 -20 38 -20 t38 20z" fill={f('did2')} /><path d="M36 82 L50 100 L64 82z" fill="#fff" /><path d="M50 88 l-11 -5 v11z M50 88 l11 -5 v11z" fill="#14141c" /><circle cx="50" cy="88.5" r="2.6" fill="#33343f" />
      <g className="sway">
        <ellipse cx="25" cy="50" rx="4.5" ry="7" fill="#d9a78f" /><ellipse cx="75" cy="50" rx="4.5" ry="7" fill="#d9a78f" />
        <path d="M27 40 q0 -26 23 -26 t23 26 v20 q-2 22 -23 24 q-21 -2 -23 -24z" fill={f('did')} />
        <path d="M26 44 Q24 12 50 11 Q76 12 74 44 Q72 28 62 24 Q50 30 34 23 Q28 30 26 44z" fill="#2a2a33" />{line('M34 19 q14 -6 30 -1', '#5b5b6b', 2.4)}
        <Eyes y={46} r={5.2} look={[0, 1.8]} />{line('M32 42 q7 -4 14 0 M54 42 q7 -4 14 0', '#d9a78f', 3.6)}
        {line('M32 36 q6 -5 12 -2 M57 31 q6 -3 12 3', '#2a2a33', 2.8)}
        <circle cx="61" cy="46" r="8.6" fill="#dff4ff" fillOpacity=".25" stroke="#e8bd4b" strokeWidth="2.2" />{line('M69 50 q5 14 1 28', '#e8bd4b', 1.6)}
        <path d="M49 46 l-3 13 h7" fill="none" stroke="#b97c63" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <Mouth y={71} w={6} h={2.4} />
        <path d="M50 63 q-7 -3 -14 3 q7 3 14 0 q7 3 14 0 q-7 -6 -14 -3z" fill="#2a2a33" />
      </g>
    </>
  ),
  hush: () => (
    <>
      <defs><Shade id="hush" from="#ffffff" to="#d5dce4" /><Shade id="hush2" from="#33343f" to="#0d0e14" /></defs>
      <clipPath id="nf-hushbody"><path d="M16 100 q3 -20 34 -20 t34 20z" /></clipPath>
      <g clipPath="url(#nf-hushbody)"><rect y="78" width="100" height="24" fill="#fff" />{[84, 91, 98].map((y) => <rect key={y} y={y} width="100" height="3.6" fill="#1b1c26" />)}</g>
      <path d="M36 82 q14 9 28 0 l-5 12 l-9 -7 l-9 7z" fill="#e63946" />
      <g className="sway">
        <ellipse cx="50" cy="51" rx="26" ry="32" fill={f('hush')} />
        <path d="M24 46 q0 -14 6 -20 h40 q6 6 6 20 q-6 -12 -12 -14 q-14 5 -28 0 q-8 3 -12 14z" fill="#1b1c26" />
        {line('M39 38 v18 M61 38 v18', '#1b1c26', 3)}
        <Eyes y={48} r={6} look={[0, 0.6]} />
        <path d="M39 59 q-3 5 0 7 q3 -2 0 -7z" fill="#3fa7ff" />
        <Mouth y={69} w={7} h={3} fill="#d11f36" />
        <path d="M20 26 Q22 9 52 8 Q82 10 80 26 Q50 33 20 26z" fill={f('hush2')} />{line('M52 8 q0 -4 3 -5', '#0d0e14', 3)}
        <circle cx="75" cy="18" r="6" fill="#e63946" /><circle cx="75" cy="18" r="2" fill="#ffd84d" />
      </g>
      {/* a hand against the glass */}
      <g fill="#fff" stroke="#b9c2cc" strokeWidth="1.2"><rect x="7" y="58" width="5" height="16" rx="2.5" /><rect x="12.6" y="55" width="5" height="18" rx="2.5" /><rect x="18.2" y="57" width="5" height="16" rx="2.5" /><rect x="7" y="68" width="16.5" height="15" rx="6" /><rect x="22" y="70" width="8" height="5" rx="2.5" transform="rotate(-28 22 72)" /></g>
    </>
  ),
  al: () => (
    <>
      <defs><Shade id="al" from="#ffcfa6" to="#dd8d62" /><Shade id="al2" from="#ffffff" to="#dde2ee" /></defs>
      <path d="M12 100 q4 -20 38 -20 t38 20z" fill={f('al2')} />{[42, 58].map((x) => <circle key={x} cx={x} cy="95" r="2.4" fill="#33283a" />)}<path d="M32 82 q18 10 36 0 l-3 9 q-15 5 -30 0z" fill="#e63946" />
      <g className="sway">
        <circle cx="21" cy="55" r="5" fill="#dd8d62" /><circle cx="79" cy="55" r="5" fill="#dd8d62" />
        <path d="M22 50 q0 -20 28 -20 t28 20 q3 34 -28 36 q-31 -2 -28 -36z" fill={f('al')} />
        <Eyes y={49} r={6} />{line('M31 41 q7 -5 13 0 M56 41 q6 -5 13 0', '#5b2c17', 4)}
        <circle cx="31" cy="62" r="5" fill="#ff7a5c" opacity=".5" /><circle cx="69" cy="62" r="5" fill="#ff7a5c" opacity=".5" />
        <Mouth y={76} w={9} h={3.8} />
        <path d="M50 65 q-8 -3 -14 3 q-5 5 -12 0 q1 -5 5 -5 q10 -1 21 2z M50 65 q8 -3 14 3 q5 5 12 0 q-1 -5 -5 -5 q-10 -1 -21 2z" fill="#5b2c17" stroke="#5b2c17" strokeWidth="2" strokeLinejoin="round" />
        <ellipse cx="50" cy="59" rx="7" ry="5.4" fill="#f07c5e" />
        <path d="M27 34 Q8 28 17 14 Q25 5 35 10 Q42 -1 54 4 Q62 -1 70 8 Q86 6 86 20 Q85 31 73 34z" fill={f('al2')} /><path d="M26 29 q24 -6 48 0 v9 q-24 -6 -48 0z" fill="#fff" stroke="#cdd4e4" strokeWidth="1.4" />
        <g fontFamily="Arial Black, sans-serif" fontWeight="900" fontSize="11"><text x="29" y="24" fill="#e63946" transform="rotate(-12 29 24)">A</text><text x="46" y="20" fill="#2a9d8f">B</text><text x="63" y="22" fill="#e08a00" transform="rotate(10 63 22)">C</text></g>
      </g>
    </>
  ),
  margo: () => (
    <>
      <defs><Shade id="mar" from="#c98a5e" to="#8d5535" /><Shade id="mar2" from="#f3dfae" to="#c39a57" /></defs>
      <path d="M12 100 q4 -20 38 -20 t38 20z" fill="#c39a57" /><path d="M34 82 L50 98 L66 82 L60 78 H40z" fill="#dc4f3a" />{line('M22 88 L40 100', '#6b4424', 4)}
      <g className="sway">
        <path d="M22 40 q-6 36 8 42 h40 q14 -6 8 -42z" fill="#4b2316" />
        <path d="M28 42 h44 q2 34 -22 40 q-24 -6 -22 -40z" fill={f('mar')} />
        <Eyes y={52} r={6.4} look={[1.6, -1]} />
        <path d="M47 60 q3 4 6 0" fill="none" stroke="#6b3a22" strokeWidth="2.4" strokeLinecap="round" />
        <Mouth y={70} w={9} h={3.6} fill="#7c1f22" />
        {[[34, 62], [38, 64], [62, 64], [66, 62]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.2" fill="#6b3a22" />)}
        <path d="M26 33 Q26 8 50 8 T74 33z" fill={f('mar2')} /><path d="M26 27 q24 6 48 0 v7 q-24 5 -48 0z" fill="#8a4b28" />
        <path d="M10 39 Q26 28 50 30 T90 39 Q72 43 50 40 T10 39z" fill={f('mar2')} stroke="#a37a3c" strokeWidth="1" />
        <circle cx="50" cy="20" r="7" fill="#fff" stroke="#8a4b28" strokeWidth="2" /><path d="M50 14.5 l2.4 5.5 h-4.8z" fill="#e63946" /><path d="M50 25.5 l2.4 -5.5 h-4.8z" fill="#33415c" />
      </g>
      <g transform="rotate(-10 87 78)"><path d="M76 64 l7 3 l7 -3 l7 3 v26 l-7 -3 l-7 3 l-7 -3z" fill="#fff7df" stroke="#b08d52" strokeWidth="1.2" strokeLinejoin="round" />{line('M80 72 q5 6 8 2 t6 8', '#e63946', 1.8, { strokeDasharray: '2 3' })}</g>
    </>
  ),
  curt: () => (
    <>
      <defs><Shade id="curt" from="#ffd3b0" to="#dc9a74" /><Shade id="curt2" from="#5b3fa0" to="#2a1a5c" /></defs>
      <path d="M12 100 q4 -20 38 -20 t38 20z" fill={f('curt2')} /><path d="M39 81 L50 97 L61 81z" fill="#ffd23f" />
      <g className="sway">
        <circle cx="25" cy="50" r="4.6" fill="#dc9a74" /><circle cx="75" cy="50" r="4.6" fill="#dc9a74" />
        <path d="M28 24 h44 q4 0 4 5 v34 q-1 20 -18 21 h-16 q-17 -1 -18 -21 v-34 q0 -5 4 -5z" fill={f('curt')} />
        <path d="M24 38 v-14 q0 -10 12 -10 h30 q10 0 10 10 v14 q-3 -9 -7 -10 h-38 q-5 1 -7 10z" fill="#33241f" />
        <Eyes y={47} r={5.8} look={[0, 0.6]} />
        {/* half-lidded: everything is a bit much */}
        <path d="M32.2 46.8 a6.8 6.8 0 0 1 13.6 0z M54.2 46.8 a6.8 6.8 0 0 1 13.6 0z" fill="#e8ab83" />{line('M31 46.6 h16 M53 46.6 h16', '#8c5a40', 2)}{line('M31 36.5 h14 M55 36.5 h14', '#33241f', 4)}
        <path d="M50 49 v8 h-4" fill="none" stroke="#b8734f" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <Mouth y={69} w={7} h={1.8} />
      </g>
      {/* the least anyone can say */}
      <path d="M74 6 h20 q4 0 4 4 v9 q0 4 -4 4 h-9 l-7 6 l1 -6 h-5 q-4 0 -4 -4 v-9 q0 -4 4 -4z" fill="#fff" /><circle cx="84" cy="14.5" r="2.4" fill="#8f2560" />
    </>
  ),
  merle: () => (
    <>
      <defs><Shade id="merle" from="#ffdcc0" to="#dfa07c" /><Shade id="merle2" from="#4b57c9" to="#1f2470" /><Shade id="merle3" from="#ffffff" to="#cdd6ea" /></defs>
      <path d="M12 100 q4 -20 38 -20 t38 20z" fill={f('merle2')} />
      <g className="sway">
        <path d="M27 54 q-6 40 23 46 q29 -6 23 -46z" fill={f('merle3')} />{line('M38 78 q2 10 7 15 M62 78 q-2 10 -7 15 M50 80 v14', '#aab6d0', 2)}
        <path d="M29 44 h42 q2 26 -21 30 q-23 -4 -21 -30z" fill={f('merle')} />
        <Eyes y={52} r={6.2} look={[0.6, -0.8]} />{line('M30 43 q8 -6 14 0 M56 43 q6 -6 14 0', '#eef2fb', 4.6)}
        <ellipse cx="50" cy="61" rx="5.6" ry="4.4" fill="#e58a6e" />
        <Mouth y={74} w={7} h={3} />
        <path d="M50 66 q-8 -3 -17 5 q9 4 17 -1 q8 5 17 1 q-9 -8 -17 -5z" fill="#fff" />
        <path d="M16 41 Q32 33 50 34 T84 41 Q68 47 50 45 T16 41z" fill={f('merle2')} /><path d="M28 38 Q38 20 46 5 Q56 -1 66 7 Q58 7 60 14 Q66 26 72 38 Q50 31 28 38z" fill={f('merle2')} />
        <path d="M29 37 q21 -7 42 0 l1.5 4 q-22 -6 -45 0z" fill="#e9c46a" />
        <path d="M49 16 l1.6 3.6 l3.8 .4 l-2.8 2.6 l.8 3.8 l-3.4 -2 l-3.4 2 l.8 -3.8 l-2.8 -2.6 l3.8 -.4z" fill="#ffe07a" /><circle cx="60" cy="27" r="1.6" fill="#ffe07a" /><circle cx="40" cy="28" r="1.3" fill="#ffe07a" />
      </g>
      {/* the front of his tower: a brass arch, a shine on the glass and, if you look, a slot */}
      <path d="M0 0 H100 V100 H93 V48 Q93 7 50 7 T7 48 V100 H0z" fill="#b8862f" opacity=".92" /><path d="M7 100 V48 Q7 7 50 7 T93 48 V100" fill="none" stroke="#ffe3a0" strokeWidth="1.6" />
      {line('M17 40 q3 -15 14 -22', '#ffffff', 2.6, { opacity: 0.45 })}<rect x="94.6" y="70" width="3" height="10" rx="1.2" fill="#3a2708" />
    </>
  ),
};

/** `bare`: the king without his crown. */
export function NarratorFace({ who, talking = false, bare = false }: { who: NarratorId; talking?: boolean; bare?: boolean }) {
  const [a, b] = BACK[who];
  return (
    <svg className={`nar-face nar-${who}${talking ? ' talking' : ''}`} viewBox="0 0 100 100" aria-hidden>
      <defs><radialGradient id={`nf-back-${who}`} cx=".5" cy=".3" r=".85"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></radialGradient></defs>
      <rect width="100" height="100" fill={`url(#nf-back-${who})`} />
      {DRAW[who](bare)}
    </svg>
  );
}
