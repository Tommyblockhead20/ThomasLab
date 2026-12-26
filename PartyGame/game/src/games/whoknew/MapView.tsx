// Stylized map for reveals: fits the view to the points, draws rough land outlines, dots and great-distance lines.
import { BORDERS, LAND } from '../../../shared/geo-outlines';

interface Pt {
  label: string;
  lat: number;
  lon: number;
  player?: string;
}

export function MapView({ points, lines = [], colorOf }: { points: Pt[]; lines?: [number, number][]; colorOf: (player?: string) => string }) {
  if (!points.length) return null;
  const W = 900,
    H = 520;
  let minLat = Math.min(...points.map((p) => p.lat)),
    maxLat = Math.max(...points.map((p) => p.lat)),
    minLon = Math.min(...points.map((p) => p.lon)),
    maxLon = Math.max(...points.map((p) => p.lon));
  // Minimum span so a single city still shows its surroundings, plus padding.
  const padLat = Math.max(4, (maxLat - minLat) * 0.25),
    padLon = Math.max(6, (maxLon - minLon) * 0.2);
  minLat -= padLat;
  maxLat += padLat;
  minLon -= padLon;
  maxLon += padLon;
  const midLat = (minLat + maxLat) / 2;
  const kx = Math.cos((Math.max(-70, Math.min(70, midLat)) * Math.PI) / 180);
  // Fit while keeping the aspect ratio honest.
  let spanX = (maxLon - minLon) * kx,
    spanY = maxLat - minLat;
  if (spanX / spanY > W / H) spanY = (spanX * H) / W;
  else spanX = (spanY * W) / H;
  const cx = ((minLon + maxLon) / 2) * kx,
    cy = (minLat + maxLat) / 2;
  const x = (lon: number) => ((lon * kx - (cx - spanX / 2)) / spanX) * W;
  const y = (lat: number) => ((cy + spanY / 2 - lat) / spanY) * H;
  const path = (pts: [number, number][], close: boolean) => pts.map(([lo, la], i) => `${i ? 'L' : 'M'}${x(lo).toFixed(1)},${y(la).toFixed(1)}`).join('') + (close ? 'Z' : '');
  return (
    <svg className="wk-map" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Map showing ${points.map((p) => p.label).join(', ')}`}>
      <rect width={W} height={H} className="wk-sea" rx="18" />
      {LAND.map((l, i) => (
        <path key={i} d={path(l.pts, true)} className={`wk-land c${l.c}`} />
      ))}
      {BORDERS.map((b, i) => (
        <path key={i} d={path(b, false)} className="wk-border" />
      ))}
      {lines.map(([a, b], i) => {
        const p = points[a],
          q = points[b];
        if (!p || !q) return null;
        return <line key={i} x1={x(p.lon)} y1={y(p.lat)} x2={x(q.lon)} y2={y(q.lat)} className="wk-line" style={{ animationDelay: `${0.3 + i * 0.4}s` }} />;
      })}
      {points.map((p, i) => (
        // The place and the drop are on two layers: an animated transform replaces the one that says where.
        <g key={i} transform={`translate(${x(p.lon)},${y(p.lat)})`}>
          <g className="wk-pin" style={{ animationDelay: `${i * 0.15}s` }}>
            <circle r={p.player ? 13 : 11} fill={p.player ? colorOf(p.player) : '#fff'} stroke="#1b1b2f" strokeWidth={3} />
            <text y={-20} textAnchor="middle">
              {p.label}
            </text>
          </g>
        </g>
      ))}
    </svg>
  );
}
