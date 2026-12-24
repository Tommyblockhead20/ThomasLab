// Tap-to-pin world map for King of the Skill (local outlines only, no map tiles). Also shows reveal pins.
import { useState } from 'react';
import { BORDERS, LAND } from '../../../shared/geo-outlines';

type Pt = { lat: number; lng: number };
// Latitudes outside TOP..BOTTOM (polar ice nobody pins) are cropped so the land fills more of the frame.
const TOP = 84,
  BOTTOM = -58,
  W = 720,
  H = Math.round((W * (TOP - BOTTOM)) / 360);

/** Outlines that cross the 180° line (Russia's far east) would draw a band right across the map. Unwrap their
 *  longitudes so each ring is continuous, then add a copy shifted by 360° for the part past the edge. */
function unwrap(pts: [number, number][]): [number, number][][] {
  let off = 0;
  const out: [number, number][] = pts.map(([lo, la], i) => {
    if (i) {
      const d = lo + off - (pts[i - 1][0] + off);
      if (d > 180) off -= 360;
      else if (d < -180) off += 360;
    }
    return [lo + off, la];
  });
  const lo = Math.min(...out.map((p) => p[0])),
    hi = Math.max(...out.map((p) => p[0]));
  const rings = [out];
  if (hi > 180) rings.push(out.map(([a, b]) => [a - 360, b]));
  if (lo < -180) rings.push(out.map(([a, b]) => [a + 360, b]));
  return rings;
}
const LAND_RINGS = LAND.flatMap((l) => unwrap(l.pts).map((pts) => ({ pts, c: l.c })));
const BORDER_LINES = BORDERS.flatMap((b) => unwrap(b));

export function WorldMap({ onPin, pin, pins = [], answer, colorOf }: { onPin?: (p: Pt) => void; pin?: Pt | null; pins?: (Pt & { id: string })[]; answer?: Pt; colorOf?: (id: string) => string }) {
  // view: centre and zoom. First tap zooms in 3x around the tap; taps while zoomed drop the pin.
  const [view, setView] = useState<{ cx: number; cy: number; z: number }>({ cx: 0, cy: 0, z: 1 });
  const sw = 360 / view.z,
    sh = (TOP - BOTTOM) / view.z;
  const x0 = Math.max(-180, Math.min(180 - sw, view.cx - sw / 2)),
    y0 = Math.max(-TOP, Math.min(-BOTTOM - sh, -view.cy - sh / 2)); // y in "-lat" space
  const X = (lng: number) => ((lng - x0) / sw) * W;
  const Y = (lat: number) => ((-lat - y0) / sh) * H;
  const path = (pts: [number, number][], close: boolean) => pts.map(([lo, la], i) => `${i ? 'L' : 'M'}${X(lo).toFixed(1)},${Y(la).toFixed(1)}`).join('') + (close ? 'Z' : '');
  const tap = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!onPin) return;
    const r = e.currentTarget.getBoundingClientRect();
    const lng = x0 + ((e.clientX - r.left) / r.width) * sw;
    const lat = -(y0 + ((e.clientY - r.top) / r.height) * sh);
    if (view.z === 1) setView({ cx: lng, cy: lat, z: 4 });
    else onPin({ lat: +lat.toFixed(3), lng: +lng.toFixed(3) });
  };
  const dot = (p: Pt, fill: string, r = 8, key?: string, cls = '', delay = 0) => <circle key={key} className={cls} style={delay ? { animationDelay: `${delay}ms` } : undefined} cx={X(p.lng)} cy={Y(p.lat)} r={r} fill={fill} stroke="#1b1b2f" strokeWidth={3} />;
  return (
    <div className="ks-mapwrap">
      <svg className="ks-map" viewBox={`0 0 ${W} ${H}`} onClick={tap} role="img" aria-label="World map">
        <rect width={W} height={H} className="wk-sea" />
        {LAND_RINGS.map((l, i) => (
          <path key={i} d={path(l.pts, true)} className={`wk-land c${l.c}`} />
        ))}
        {BORDER_LINES.map((b, i) => (
          <path key={i} d={path(b, false)} className="wk-border" />
        ))}
        {answer && pins.map((p) => <line key={'l' + p.id} className="ks-pinline" pathLength={1} x1={X(p.lng)} y1={Y(p.lat)} x2={X(answer.lng)} y2={Y(answer.lat)} stroke={colorOf?.(p.id) ?? '#ccc'} />)}
        {pins.map((p, i) => dot(p, colorOf?.(p.id) ?? '#ccc', 8, p.id, 'ks-pin', 150 + i * 120))}
        {answer && dot(answer, '#fff', 11, 'ans', 'ks-pin ks-pin-answer', 700)}
        {answer && (
          <text x={X(answer.lng)} y={Y(answer.lat) - 16} textAnchor="middle" className="ks-maplabel ks-star">
            ★
          </text>
        )}
        {pin && dot(pin, '#ffc93c', 9, `${pin.lat},${pin.lng}`, 'ks-pin')}
      </svg>
      {onPin && (
        <p className="hint">
          {view.z === 1 ? 'Tap to zoom in.' : 'Tap to drop your pin.'}{' '}
          {view.z > 1 && (
            <button className="btn ghost small" onClick={() => setView({ cx: 0, cy: 0, z: 1 })}>
              Zoom out
            </button>
          )}
        </p>
      )}
    </div>
  );
}
