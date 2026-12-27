// The dethroning, as its own full-screen scene. It plays after a run ends and before the answer is shown.
// Beats (seconds): 0 challenger arrives, 1.7 the hit, 2.4 title, 3.1 the challenger takes the hill, 3.7 crown lands.
import { useEffect } from 'react';
import type { PlayerInfo } from '../../../shared/types';
import { COSMETIC_BY_ID } from '../../../shared/cosmetics';
import { playSfx } from '../../audio';
import { useCharacterPic } from '../../ui/character';

const TEXT: Record<string, string> = {
  crown: 'Crown knocked clean off!',
  pushed: 'Shoved off the hill!',
  guillotine: 'Off with their crown!',
  trapdoor: 'Trapdoor!',
  catapult: 'Catapulted into the moat!',
  thief: 'Crown stolen!',
};

/** The crown thief: not a player, but dressed like one. */
const THIEF = { avatar: '🦝', color: '#2b2b35', look: ['ninjaMask'] } as PlayerInfo;

/** A player's 3D character standing on (0, 0); a robed emoji if the device can't draw it. */
function Figure({ p, robe, mood = 'idle' }: { p?: PlayerInfo; robe: string; mood?: 'idle' | 'cheer' | 'wave' }) {
  // Hats off: the crown goes there.
  const pic = useCharacterPic(p && { ...p, look: p.look?.filter((id) => COSMETIC_BY_ID[id]?.slot !== 'hat') }, mood);
  // The picture is 3 units square with the feet 0.12 above its bottom edge; the head's top lands at about -166, where the crown sits.
  if (pic) return <image href={pic} x={-142} y={-276} width={284} height={284} />;
  return (
    <>
      <path d="M-30 0 L-46 6 L-34 -78 Q0 -98 34 -78 L46 6 L30 0 Z" fill={robe} stroke="#1c1030" strokeWidth="5" strokeLinejoin="round" />
      <path d="M-36 -74 Q0 -52 36 -74 L32 -88 Q0 -100 -32 -88 Z" fill="#fff6e0" stroke="#1c1030" strokeWidth="4" />
      <circle cy="-122" r="45" fill={p?.color ?? '#999'} stroke="#1c1030" strokeWidth="5" />
      <text y="-120" fontSize="54" textAnchor="middle" dominantBaseline="central">{p?.avatar ?? '🙂'}</text>
    </>
  );
}
function Crown() {
  return (
    <g>
      <path d="M-34 0 L-42 -42 L-19 -22 L0 -54 L19 -22 L42 -42 L34 0 Z" fill="#ffc93c" stroke="#7a4b00" strokeWidth="5" strokeLinejoin="round" />
      <rect x="-35" y="-5" width="70" height="13" rx="4" fill="#e9a11c" stroke="#7a4b00" strokeWidth="4" />
      <circle cy="-15" r="6" fill="#ef476f" /><circle cx="-20" cy="-11" r="4" fill="#4cc9f0" /><circle cx="20" cy="-11" r="4" fill="#4cc9f0" />
    </g>
  );
}

export function Dethrone({ anim, king, taker, title, text }: { anim: string; king?: PlayerInfo; taker?: PlayerInfo; title: string; text: string }) {
  const hasTaker = !!taker;
  useEffect(() => {
    playSfx('sting');
    const cues = [
      setTimeout(() => playSfx('whoosh'), 1450),
      setTimeout(() => playSfx('crash'), 1700),
      setTimeout(() => playSfx(hasTaker ? 'cheer' : 'lose'), 3700),
    ];
    return () => cues.forEach(clearTimeout);
  }, [hasTaker]);
  return (
    <div className={`ksd ksd-${anim} ${taker ? '' : 'ksd-nobody'}`} role="img" aria-label={`${text} ${TEXT[anim] ?? ''}`}>
      <svg viewBox="0 0 1200 675" preserveAspectRatio="xMidYMax slice">
        <defs>
          <linearGradient id="ksd-sky" x2="0" y2="1"><stop stopColor="#3a1c71" /><stop offset=".55" stopColor="#d76d77" /><stop offset="1" stopColor="#ffaf7b" /></linearGradient>
          <linearGradient id="ksd-hill" x2="0" y2="1"><stop stopColor="#5fa777" /><stop offset="1" stopColor="#24563f" /></linearGradient>
          {/* The trapdoor swallows the king: nothing below the lip of the hole is drawn. */}
          <clipPath id="ksd-hole"><rect x="-100" y="-900" width="1400" height="1323" /></clipPath>
        </defs>
        <rect width="1200" height="675" fill="url(#ksd-sky)" />
        <circle cx="600" cy="330" r="210" fill="#ffe29a" opacity=".45" /><circle cx="600" cy="330" r="150" fill="#fff1c1" opacity=".6" />
        <g className="ksd-shake">
          <path d="M60 520 V330 h28 v-24 h20 v24 h24 v-24 h20 v24 h28 v70 h70 v-28 h18 v28 h20 v-28 h18 v28 h20 V520 Z" fill="#2b1746" opacity=".75" />
          <path d="M1140 520 V350 h-26 v-22 h-20 v22 h-22 v-22 h-20 v22 h-26 v80 h-70 V520 Z" fill="#2b1746" opacity=".6" />
          {/* The far ridge in front of the castles, so they stand on something. */}
          <path d="M0 675 V500 Q120 470 250 490 T560 520 Q760 540 930 492 T1200 478 V675 Z" fill="#5a2a56" />
          <path d="M0 675 V560 Q250 545 400 455 Q450 420 490 418 H710 Q750 420 800 455 Q950 545 1200 560 V675 Z" fill="url(#ksd-hill)" stroke="#173d2c" strokeWidth="6" />
          <path className="ksd-moat" d="M-10 690 V588 Q80 566 180 590 T390 612 Q500 630 580 690 Z" fill="#3aa9f8" stroke="#1f6fb0" strokeWidth="5" />
          <path d="M30 618 q22 -10 44 0 t44 0 M180 636 q22 -10 44 0 t44 0 M70 654 q22 -10 44 0" fill="none" stroke="#bfe6ff" strokeWidth="5" strokeLinecap="round" opacity=".7" />
          <g transform="translate(600 418)">
            <path d="M-66 0 V-205 Q-60 -240 0 -250 Q60 -240 66 -205 V0 Z" fill="#8c2f4b" stroke="#ffc93c" strokeWidth="9" />
            <path d="M-46 -30 V-196 Q-42 -220 0 -228 Q42 -220 46 -196 V-30 Z" fill="#a53a59" />{[[-22, -180], [22, -180], [0, -150], [-22, -120], [22, -120]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="4" fill="#ffc93c" />)}
            <circle cy="-254" r="13" fill="#ffc93c" stroke="#7a4b00" strokeWidth="4" />
            <path d="M-62 -34 Q0 -48 62 -34 V-8 H-62 Z" fill="#c2486a" stroke="#6d2038" strokeWidth="4" strokeLinejoin="round" /><rect x="-72" y="-10" width="144" height="14" rx="4" fill="#ffc93c" stroke="#7a4b00" strokeWidth="4" />
            <rect x="-84" y="-78" width="24" height="78" rx="6" fill="#ffc93c" stroke="#7a4b00" strokeWidth="4" /><rect x="60" y="-78" width="24" height="78" rx="6" fill="#ffc93c" stroke="#7a4b00" strokeWidth="4" />
          </g>
          {anim === 'trapdoor' && <ellipse className="ksd-pit" cx="600" cy="422" rx="92" ry="17" fill="#120a1f" stroke="#7a5230" strokeWidth="6" />}
          {anim === 'catapult' && (
            <g transform="translate(600 420)">
              <g className="ksd-arm"><rect x="-70" y="-12" width="230" height="16" rx="6" fill="#8a5a3c" stroke="#3b2412" strokeWidth="4" /><path d="M-86 -22 Q-50 4 -12 -22 V-6 Q-50 10 -86 -6 Z" fill="#6b4322" stroke="#3b2412" strokeWidth="4" strokeLinejoin="round" /></g>
              <g className="ksd-stand"><path d="M112 8 L152 -26 h16 L208 8 Z" fill="#6b4322" stroke="#3b2412" strokeWidth="4" strokeLinejoin="round" /><circle cx="160" cy="-5" r="9" fill="#c9ced8" stroke="#3b2412" strokeWidth="4" /></g>
            </g>
          )}
          <g clipPath={anim === 'trapdoor' ? 'url(#ksd-hole)' : undefined}>
            <g transform="translate(600 418)"><g className="ksd-king"><Figure p={king} robe="#7b2cbf" /></g></g>
          </g>
          {anim === 'catapult' && (
            <g className="ksd-splash" transform="translate(150 606)">
              {[-50, -25, 0, 25, 50].map((x, i) => <path key={x} d={`M${x} 0 q${x / 3} ${-60 - (i % 2) * 40} ${x / 1.5} -10`} stroke="#d9f1ff" strokeWidth="12" fill="none" strokeLinecap="round" />)}
            </g>
          )}
          {taker && <g transform="translate(290 512)"><g className="ksd-taker"><Figure p={taker} robe="#2a6f97" mood="wave" /></g></g>}
          <g transform="translate(600 254)"><g className="ksd-hat"><Crown /></g></g>
          {anim === 'crown' && (
            <g transform="translate(0 232)"><g className="ksd-glove">
              <rect x="-700" y="-9" width="700" height="18" fill="#adb5bd" stroke="#343a40" strokeWidth="4" />
              <path d="M14 -34 Q20 -62 58 -60 Q104 -54 106 -4 Q104 44 56 46 Q24 46 14 32 Z" fill="#ef233c" stroke="#5a0a16" strokeWidth="6" strokeLinejoin="round" /><path d="M26 14 Q22 -10 48 -8 L74 -4 Q90 0 86 14 Q82 24 66 22 L40 26 Q28 26 26 14 Z" fill="#ff5468" stroke="#5a0a16" strokeWidth="5" strokeLinejoin="round" /><path d="M62 -46 Q86 -42 92 -20" fill="none" stroke="#ff9aa7" strokeWidth="7" strokeLinecap="round" /><rect x="-14" y="-30" width="32" height="60" rx="6" fill="#fff1dc" stroke="#5a0a16" strokeWidth="6" />
            </g></g>
          )}
          {anim === 'guillotine' && (
            <g transform="translate(600 418)"><g className="ksd-frame">
              <rect x="-104" y="-330" width="22" height="330" fill="#8a5a3c" stroke="#3b2412" strokeWidth="5" /><rect x="82" y="-330" width="22" height="330" fill="#8a5a3c" stroke="#3b2412" strokeWidth="5" />
              <rect x="-118" y="-350" width="236" height="26" fill="#6b4322" stroke="#3b2412" strokeWidth="5" />
              <path className="ksd-blade" d="M-82 -322 H82 V-262 L-82 -290 Z" fill="#dee2e6" stroke="#495057" strokeWidth="5" />
            </g></g>
          )}
          {anim === 'thief' && (
            <g transform="translate(600 -320)"><g className="ksd-raccoon">
              <line y2="540" stroke="#c8a26a" strokeWidth="7" />
              <g transform="translate(-52 600) scale(.72)"><Figure p={THIEF} robe="#2b2b35" mood="wave" /></g>
            </g></g>
          )}
          {anim !== 'trapdoor' && <g transform="translate(600 232) scale(.6)"><path className="ksd-pow" d="M0 -120 L28 -50 L100 -76 L62 -14 L126 24 L50 36 L54 112 L0 58 L-54 112 L-50 36 L-126 24 L-62 -14 L-100 -76 L-28 -50 Z" fill="#fff3c4" stroke="#ff9f1c" strokeWidth="9" strokeLinejoin="round" /></g>}
        </g>
      </svg>
      <div className="ksd-title">{title}</div>
      <div className="ksd-caption">
        <b>{text}</b>
        <span>{TEXT[anim]}</span>
      </div>
    </div>
  );
}
