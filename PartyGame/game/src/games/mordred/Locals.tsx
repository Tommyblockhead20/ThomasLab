// The people you meet on the road, and what turns out to be underneath some of them.
import { useEffect, useState } from 'react';
import { cap, LETTER, lineTime, type Quest } from '../../../shared/mordred-rules';
import { arthurArt, gloating, GUINEVERE, localArt, MINION } from './art/locals';
import { knightArt } from './art/knights';

/** A local's portrait. `talking` moves the mouth. */
export function Portrait({ who, talking = false, className = '' }: { who: string; talking?: boolean; className?: string }) {
  return <span className={`loc ${talking ? 'talking' : ''} ${className}`} dangerouslySetInnerHTML={{ __html: localArt(who) }} aria-hidden />;
}

/** Somebody walks up and says their piece, a letter at a time. */
export function Encounter({ art, name, line, className = '' }: { art: string; name: string; line: string; className?: string }) {
  const still = document.documentElement.classList.contains('calm'), [said, setSaid] = useState(still ? line.length : 0);
  useEffect(() => {
    if (still) return setSaid(line.length);
    setSaid(0);
    let t: ReturnType<typeof setInterval> | undefined;
    const go = setTimeout(() => { t = setInterval(() => setSaid((n) => Math.min(line.length, n + 1)), LETTER); }, 1100);
    return () => { clearTimeout(go); clearInterval(t); };
  }, [line, still]);
  const talking = said > 0 && said < line.length;
  return (
    <div className={`mm-meet ${className}`}>
      <span className={`loc ${talking ? 'talking' : ''}`} dangerouslySetInnerHTML={{ __html: art }} aria-hidden />
      <div className="mm-speech"><b>{name}</b><p><span>{line.slice(0, said)}</span><span className="to-come">{line.slice(said)}</span></p></div>
    </div>
  );
}
/** Somebody on the road: a bit about themselves, and then the point. */
export function Meeting({ who, lore, line }: { who: string; lore: string; line: string }) {
  const [told, setTold] = useState(document.documentElement.classList.contains('calm'));
  useEffect(() => { const t = setTimeout(() => setTold(true), lineTime(lore)); return () => clearTimeout(t); }, [lore]);
  return <Encounter art={localArt(who)} name={cap(who)} line={told ? line : lore} />;
}
/** The king, with whatever is home so far. */
export const audience = (line: string, home: boolean[], className = '') => <Encounter key={line} art={arthurArt(home)} name="King Arthur" line={line} className={className} />;
/** Whoever is sending them off. */
export const farewell = (quest: Quest, home: boolean[]) => (quest.from === 'King Arthur' ? audience(quest.ask, home) : <Encounter key={quest.ask} art={GUINEVERE} name={quest.from} line={quest.ask} />);
export const gloat = (line: string, crowned: boolean) => <Encounter key={line} art={gloating(crowned)} name="A Minion of Mordred" line={line} className="wide" />;

/** The helmet comes off, and it was one of them all along. */
export function Traitor({ alias, delay }: { alias: number; delay: number }) {
  return <div className="mm-traitor" style={{ '--wait': `${delay}s` } as React.CSSProperties}><svg className="was" viewBox="-60 -118 124 122" dangerouslySetInnerHTML={{ __html: knightArt(alias) }} /><span className="loc is" dangerouslySetInnerHTML={{ __html: MINION }} /><i className="puff" /></div>;
}

/** Off comes the costume. */
export function Unmasked({ who, delay }: { who: string; delay: number }) {
  return (
    <figure className="mm-unmasked" style={{ '--wait': `${delay}s` } as React.CSSProperties}>
      <div><span className="loc was" dangerouslySetInnerHTML={{ __html: localArt(who) }} /><span className="loc is talking" dangerouslySetInnerHTML={{ __html: MINION }} /><i className="puff" /></div>
      <figcaption>{cap(who)}</figcaption>
    </figure>
  );
}
