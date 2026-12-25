import { lazy, Suspense, useEffect, useState } from 'react';
import { Landing } from './screens/Landing';

/** A page that can't fetch its own code tries again, then starts over. */
const again = <T,>(get: () => Promise<T>): Promise<T> =>
  get().catch(() => new Promise<T>((ok, no) => setTimeout(() => get().then(ok, no), 1500))).catch((e) => { setTimeout(() => location.reload(), 4000); throw e; });
// The TV never needs the phone's code, nor the other way round.
const HostApp = lazy(() => again(() => import('./screens/HostApp')).then((m) => ({ default: m.HostApp })));
const PhoneApp = lazy(() => again(() => import('./screens/PhoneApp')).then((m) => ({ default: m.PhoneApp })));

type Route = { kind: 'landing' } | { kind: 'host' } | { kind: 'phone'; code: string };

function route(): Route {
  if (location.hash === '#host') return { kind: 'host' };
  const params = new URLSearchParams(location.search);
  const room = params.get('room');
  if (room != null || location.hash === '#join') return { kind: 'phone', code: (room ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) };
  return { kind: 'landing' };
}

export function App() {
  const [r, setR] = useState(route);
  useEffect(() => {
    const on = () => setR(route());
    window.addEventListener('hashchange', on);
    window.addEventListener('popstate', on);
    return () => {
      window.removeEventListener('hashchange', on);
      window.removeEventListener('popstate', on);
    };
  }, []);
  if (r.kind !== 'landing') return <Suspense fallback={null}>{r.kind === 'host' ? <HostApp /> : <PhoneApp initialCode={r.code} />}</Suspense>;
  return <Landing />;
}
