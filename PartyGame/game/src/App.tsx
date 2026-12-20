import { useEffect, useState } from 'react';
import { HostApp } from './screens/HostApp';
import { PhoneApp } from './screens/PhoneApp';
import { Landing } from './screens/Landing';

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
  if (r.kind === 'host') return <HostApp />;
  if (r.kind === 'phone') return <PhoneApp initialCode={r.code} />;
  return <Landing />;
}
