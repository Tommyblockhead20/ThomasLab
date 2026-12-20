import { networkInterfaces } from 'node:os';

/** Prefer the usual physical adapter names over VPN and virtual adapters. */
export function lanAddresses() {
  const all = Object.entries(networkInterfaces()).flatMap(([name, addresses]) => (addresses ?? [])
    .filter(a => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.'))
    .map(a => ({ name, address: a.address })));
  const rank = (name: string) => /vethernet|virtual|vpn|tailscale|loopback|wsl/i.test(name) ? 2 :
    /wi.?fi|wireless|ethernet/i.test(name) ? 0 : 1;
  return [...new Set(all.sort((a, b) => rank(a.name) - rank(b.name)).map(a => a.address))];
}
