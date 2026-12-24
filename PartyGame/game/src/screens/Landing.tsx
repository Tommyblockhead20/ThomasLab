import { useState } from 'react';
import { GAMES } from '../../shared/games';
import { PackLogo } from '../ui/PackLogo';

/** Title screen. Deliberately looks nothing like the host lobby: warm stage + spotlights instead of the
 *  neon lobby backdrop, two big choices, and the games as a scrolling marquee rather than a picker grid. */
export function Landing() {
  const [code, setCode] = useState('');
  const go = (c: string) => {
    location.href = `${location.pathname}?room=${encodeURIComponent(c)}${location.search.includes('server=') ? '&' + location.search.slice(1).split('&').filter((x) => x.startsWith('server=')).join('&') : ''}`;
  };
  const wheels = (n: number) => (
    <i className="ts-wheels" aria-hidden>
      {Array.from({ length: n }, (_, k) => (
        <b key={k} />
      ))}
    </i>
  );
  const car = (g: (typeof GAMES)[number], i: number) => (
    <li key={g.id} className="ts-car" style={{ ['--rock' as any]: `${(i % 4) * -0.37}s` }}>
      <div className={`ts-ticket pick-${g.id}`} style={{ background: `linear-gradient(150deg, ${g.palette.bg}, ${g.palette.bg2})`, color: g.palette.ink, ['--tilt' as any]: `${((i % 3) - 1) * 0.6}deg` }} title={`${g.tagline} ${g.players[0]}–${g.players[1]} players`}>
        <span className="ts-ticket-icon">{g.icon}</span>
        <b>{g.title}</b>
        <small>
          {g.players[0]}–{g.players[1]}
        </small>
      </div>
      {wheels(2)}
    </li>
  );
  return (
    <div className="landing title-screen">
      <div className="ts-stage" aria-hidden>
        <i className="ts-beam l" />
        <i className="ts-beam r" />
        <i className="ts-valance" />
        <i className="ts-floor" />
      </div>
      <header className="landing-hero">
        <h1>
          <PackLogo size="lg" />
        </h1>
        <i className="ts-impact" aria-hidden />
      </header>
      <div className="ts-choices">
        <form
          className="ts-choice join"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.length === 4) go(code);
          }}
        >
          <b>Join</b>
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))} placeholder="CODE" aria-label="Room code" autoCapitalize="characters" />
          <button className="btn alt" disabled={code.length !== 4}>
            Go
          </button>
        </form>
        <a className="ts-choice host" href="#host">
          <span className="ts-choice-art" aria-hidden>
            <i className="ts-tv" />
          </span>
          <b>Host</b>
        </a>
      </div>
      <section className="ts-train" aria-label="Games in the pack">
        <i className="ts-rails" aria-hidden />
        <ul>
          <li className="ts-loco" aria-hidden>
            <i className="ts-smoke">
              <b />
              <b />
              <b />
            </i>
            <i className="ts-chimney" />
            <i className="ts-boiler" />
            <i className="ts-cab" />
            <i className="ts-catcher" />
            {wheels(3)}
          </li>
          {GAMES.filter((g) => !g.hidden).map(car)}
        </ul>
      </section>
      <footer className="landing-foot">
        <a href="../">← thomaslab.me</a>
      </footer>
    </div>
  );
}
