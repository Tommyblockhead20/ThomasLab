// City-level places for Who Knew? profiles. US places come from the site's existing census-based
// dataset (FindYourPlace); world cities and landmarks are a small curated list of well-known coordinates.
// Players pick a place from this list, so no free-form or precise locations are ever stored.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { stripAccents } from '../shared/text';

export interface Place {
  id: string;
  label: string;
  /** Short name used in narration, e.g. "Denver". */
  short: string;
  country: string;
  region?: string;
  lat: number;
  lon: number;
  pop: number;
}

const STATE_NAMES: Record<string, string> = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware',
  DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa',
  KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota',
  MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey',
  NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon',
  PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah',
  VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming', PR: 'Puerto Rico',
};
export { STATE_NAMES };

// [name, country, lat, lon, population (approx, millions-scale ranking only)]
const WORLD: [string, string, number, number, number][] = [
  ['Toronto', 'Canada', 43.65, -79.38, 2.8e6], ['Montreal', 'Canada', 45.5, -73.57, 1.8e6], ['Vancouver', 'Canada', 49.28, -123.12, 6.6e5],
  ['Calgary', 'Canada', 51.05, -114.07, 1.3e6], ['Ottawa', 'Canada', 45.42, -75.7, 1e6], ['Edmonton', 'Canada', 53.55, -113.49, 1e6],
  ['Winnipeg', 'Canada', 49.9, -97.14, 7.5e5], ['Halifax', 'Canada', 44.65, -63.58, 4.4e5], ['Quebec City', 'Canada', 46.81, -71.21, 5.5e5],
  ['Mexico City', 'Mexico', 19.43, -99.13, 9.2e6], ['Guadalajara', 'Mexico', 20.67, -103.35, 1.4e6], ['Monterrey', 'Mexico', 25.69, -100.32, 1.1e6],
  ['Cancún', 'Mexico', 21.16, -86.85, 8.9e5], ['Tijuana', 'Mexico', 32.51, -117.04, 1.9e6], ['Havana', 'Cuba', 23.11, -82.37, 2.1e6],
  ['San Juan', 'Puerto Rico', 18.47, -66.11, 3.4e5], ['Santo Domingo', 'Dominican Republic', 18.49, -69.93, 1e6], ['Kingston', 'Jamaica', 17.97, -76.79, 6.6e5],
  ['Guatemala City', 'Guatemala', 14.63, -90.51, 1e6], ['San José', 'Costa Rica', 9.93, -84.08, 3.4e5], ['Panama City', 'Panama', 8.98, -79.52, 8.8e5],
  ['Bogotá', 'Colombia', 4.71, -74.07, 7.4e6], ['Medellín', 'Colombia', 6.24, -75.58, 2.5e6], ['Lima', 'Peru', -12.05, -77.04, 9.7e6],
  ['Quito', 'Ecuador', -0.18, -78.47, 2e6], ['Caracas', 'Venezuela', 10.48, -66.9, 2e6], ['Santiago', 'Chile', -33.45, -70.67, 6.3e6],
  ['Buenos Aires', 'Argentina', -34.6, -58.38, 3e6], ['Montevideo', 'Uruguay', -34.9, -56.16, 1.3e6], ['São Paulo', 'Brazil', -23.55, -46.63, 1.2e7],
  ['Rio de Janeiro', 'Brazil', -22.91, -43.17, 6.7e6], ['Brasília', 'Brazil', -15.79, -47.88, 3e6], ['La Paz', 'Bolivia', -16.5, -68.15, 7.6e5],
  ['London', 'United Kingdom', 51.51, -0.13, 8.9e6], ['Manchester', 'United Kingdom', 53.48, -2.24, 5.5e5], ['Birmingham', 'United Kingdom', 52.49, -1.89, 1.1e6],
  ['Edinburgh', 'United Kingdom', 55.95, -3.19, 5.3e5], ['Glasgow', 'United Kingdom', 55.86, -4.25, 6.3e5], ['Belfast', 'United Kingdom', 54.6, -5.93, 3.4e5],
  ['Dublin', 'Ireland', 53.35, -6.26, 5.9e5], ['Cork', 'Ireland', 51.9, -8.47, 2.2e5], ['Paris', 'France', 48.86, 2.35, 2.1e6], ['Lyon', 'France', 45.76, 4.84, 5.2e5],
  ['Marseille', 'France', 43.3, 5.37, 8.7e5], ['Nice', 'France', 43.7, 7.27, 3.4e5], ['Brussels', 'Belgium', 50.85, 4.35, 1.2e6], ['Amsterdam', 'Netherlands', 52.37, 4.9, 8.7e5],
  ['Rotterdam', 'Netherlands', 51.92, 4.48, 6.5e5], ['Berlin', 'Germany', 52.52, 13.4, 3.6e6], ['Munich', 'Germany', 48.14, 11.58, 1.5e6], ['Hamburg', 'Germany', 53.55, 9.99, 1.8e6],
  ['Frankfurt', 'Germany', 50.11, 8.68, 7.5e5], ['Cologne', 'Germany', 50.94, 6.96, 1.1e6], ['Zürich', 'Switzerland', 47.38, 8.54, 4.2e5], ['Geneva', 'Switzerland', 46.2, 6.14, 2e5],
  ['Vienna', 'Austria', 48.21, 16.37, 1.9e6], ['Prague', 'Czechia', 50.08, 14.44, 1.3e6], ['Warsaw', 'Poland', 52.23, 21.01, 1.8e6], ['Kraków', 'Poland', 50.06, 19.94, 7.8e5],
  ['Budapest', 'Hungary', 47.5, 19.04, 1.7e6], ['Bucharest', 'Romania', 44.43, 26.1, 1.8e6], ['Sofia', 'Bulgaria', 42.7, 23.32, 1.2e6], ['Belgrade', 'Serbia', 44.79, 20.45, 1.2e6],
  ['Zagreb', 'Croatia', 45.81, 15.98, 7.7e5], ['Athens', 'Greece', 37.98, 23.73, 6.6e5], ['Rome', 'Italy', 41.9, 12.5, 2.8e6], ['Milan', 'Italy', 45.46, 9.19, 1.4e6],
  ['Naples', 'Italy', 40.85, 14.27, 9.1e5], ['Florence', 'Italy', 43.77, 11.26, 3.7e5], ['Venice', 'Italy', 45.44, 12.33, 2.6e5], ['Madrid', 'Spain', 40.42, -3.7, 3.3e6],
  ['Barcelona', 'Spain', 41.39, 2.17, 1.6e6], ['Seville', 'Spain', 37.39, -5.98, 6.9e5], ['Valencia', 'Spain', 39.47, -0.38, 7.9e5], ['Lisbon', 'Portugal', 38.72, -9.14, 5.5e5],
  ['Porto', 'Portugal', 41.15, -8.61, 2.3e5], ['Copenhagen', 'Denmark', 55.68, 12.57, 6.4e5], ['Oslo', 'Norway', 59.91, 10.75, 7e5], ['Stockholm', 'Sweden', 59.33, 18.07, 9.8e5],
  ['Helsinki', 'Finland', 60.17, 24.94, 6.6e5], ['Reykjavík', 'Iceland', 64.15, -21.94, 1.4e5], ['Tallinn', 'Estonia', 59.44, 24.75, 4.4e5], ['Riga', 'Latvia', 56.95, 24.11, 6.1e5],
  ['Vilnius', 'Lithuania', 54.69, 25.28, 5.9e5], ['Kyiv', 'Ukraine', 50.45, 30.52, 2.9e6], ['Moscow', 'Russia', 55.76, 37.62, 1.3e7], ['Saint Petersburg', 'Russia', 59.93, 30.36, 5.4e6],
  ['Istanbul', 'Turkey', 41.01, 28.98, 1.5e7], ['Ankara', 'Turkey', 39.93, 32.86, 5.7e6], ['Tel Aviv', 'Israel', 32.09, 34.78, 4.6e5], ['Jerusalem', 'Israel', 31.77, 35.21, 9.4e5],
  ['Beirut', 'Lebanon', 33.89, 35.5, 3.6e5], ['Amman', 'Jordan', 31.95, 35.93, 4e6], ['Dubai', 'United Arab Emirates', 25.2, 55.27, 3.4e6], ['Abu Dhabi', 'United Arab Emirates', 24.45, 54.38, 1.5e6],
  ['Doha', 'Qatar', 25.29, 51.53, 9.6e5], ['Riyadh', 'Saudi Arabia', 24.71, 46.68, 7e6], ['Tehran', 'Iran', 35.69, 51.39, 8.7e6], ['Cairo', 'Egypt', 30.04, 31.24, 1e7],
  ['Casablanca', 'Morocco', 33.57, -7.59, 3.4e6], ['Marrakesh', 'Morocco', 31.63, -7.99, 9.3e5], ['Tunis', 'Tunisia', 36.81, 10.18, 6.4e5], ['Lagos', 'Nigeria', 6.52, 3.38, 1.5e7],
  ['Abuja', 'Nigeria', 9.08, 7.4, 1.2e6], ['Accra', 'Ghana', 5.6, -0.19, 2.5e6], ['Dakar', 'Senegal', 14.72, -17.47, 1.1e6], ['Addis Ababa', 'Ethiopia', 9.03, 38.74, 3.4e6],
  ['Nairobi', 'Kenya', -1.29, 36.82, 4.4e6], ['Kampala', 'Uganda', 0.35, 32.58, 1.7e6], ['Dar es Salaam', 'Tanzania', -6.79, 39.21, 4.4e6], ['Kinshasa', 'DR Congo', -4.44, 15.27, 1.4e7],
  ['Johannesburg', 'South Africa', -26.2, 28.05, 5.6e6], ['Cape Town', 'South Africa', -33.92, 18.42, 4.6e6], ['Durban', 'South Africa', -29.86, 31.02, 3.4e6],
  ['Mumbai', 'India', 19.08, 72.88, 1.2e7], ['Delhi', 'India', 28.61, 77.21, 1.6e7], ['Bengaluru', 'India', 12.97, 77.59, 8.4e6], ['Chennai', 'India', 13.08, 80.27, 7e6],
  ['Kolkata', 'India', 22.57, 88.36, 4.5e6], ['Hyderabad', 'India', 17.39, 78.49, 6.8e6], ['Pune', 'India', 18.52, 73.86, 3.1e6], ['Ahmedabad', 'India', 23.02, 72.57, 5.6e6],
  ['Karachi', 'Pakistan', 24.86, 67.01, 1.5e7], ['Lahore', 'Pakistan', 31.55, 74.34, 1.1e7], ['Dhaka', 'Bangladesh', 23.81, 90.41, 8.9e6], ['Kathmandu', 'Nepal', 27.72, 85.32, 8.5e5],
  ['Colombo', 'Sri Lanka', 6.93, 79.86, 7.5e5], ['Bangkok', 'Thailand', 13.76, 100.5, 8.3e6], ['Chiang Mai', 'Thailand', 18.79, 98.98, 1.3e5], ['Hanoi', 'Vietnam', 21.03, 105.85, 8e6],
  ['Ho Chi Minh City', 'Vietnam', 10.82, 106.63, 9e6], ['Kuala Lumpur', 'Malaysia', 3.14, 101.69, 1.8e6], ['Singapore', 'Singapore', 1.35, 103.82, 5.6e6], ['Jakarta', 'Indonesia', -6.2, 106.85, 1.06e7],
  ['Bali (Denpasar)', 'Indonesia', -8.65, 115.22, 7.3e5], ['Manila', 'Philippines', 14.6, 120.98, 1.8e6], ['Cebu City', 'Philippines', 10.32, 123.89, 9.2e5], ['Hong Kong', 'China', 22.32, 114.17, 7.5e6],
  ['Beijing', 'China', 39.9, 116.41, 2.1e7], ['Shanghai', 'China', 31.23, 121.47, 2.4e7], ['Guangzhou', 'China', 23.13, 113.26, 1.5e7], ['Shenzhen', 'China', 22.54, 114.06, 1.7e7],
  ['Chengdu', 'China', 30.57, 104.07, 1.6e7], ['Taipei', 'Taiwan', 25.03, 121.57, 2.6e6], ['Seoul', 'South Korea', 37.57, 126.98, 9.7e6], ['Busan', 'South Korea', 35.18, 129.08, 3.4e6],
  ['Tokyo', 'Japan', 35.68, 139.69, 1.4e7], ['Osaka', 'Japan', 34.69, 135.5, 2.7e6], ['Kyoto', 'Japan', 35.01, 135.77, 1.5e6], ['Sapporo', 'Japan', 43.06, 141.35, 2e6],
  ['Ulaanbaatar', 'Mongolia', 47.89, 106.91, 1.6e6], ['Sydney', 'Australia', -33.87, 151.21, 5.3e6], ['Melbourne', 'Australia', -37.81, 144.96, 5.1e6], ['Brisbane', 'Australia', -27.47, 153.03, 2.6e6],
  ['Perth', 'Australia', -31.95, 115.86, 2.1e6], ['Adelaide', 'Australia', -34.93, 138.6, 1.4e6], ['Auckland', 'New Zealand', -36.85, 174.76, 1.7e6], ['Wellington', 'New Zealand', -41.29, 174.78, 2.1e5],
  ['Christchurch', 'New Zealand', -43.53, 172.64, 3.8e5], ['Suva', 'Fiji', -18.14, 178.44, 9.4e4],
];

/** Famous places used for "who was born closest to…" questions. */
export const LANDMARKS: { name: string; lat: number; lon: number; us?: boolean }[] = [
  { name: 'the Statue of Liberty', lat: 40.689, lon: -74.045, us: true },
  { name: 'the Golden Gate Bridge', lat: 37.819, lon: -122.479, us: true },
  { name: 'the Grand Canyon', lat: 36.107, lon: -112.113, us: true },
  { name: 'Mount Rushmore', lat: 43.879, lon: -103.459, us: true },
  { name: 'the Space Needle', lat: 47.62, lon: -122.349, us: true },
  { name: 'the Gateway Arch', lat: 38.625, lon: -90.185, us: true },
  { name: 'Old Faithful', lat: 44.46, lon: -110.828, us: true },
  { name: 'the Las Vegas Strip', lat: 36.114, lon: -115.173, us: true },
  { name: 'Niagara Falls', lat: 43.083, lon: -79.074, us: true },
  { name: 'the Alamo', lat: 29.426, lon: -98.486, us: true },
  { name: 'Walt Disney World', lat: 28.385, lon: -81.564, us: true },
  { name: 'the Hollywood Sign', lat: 34.134, lon: -118.322, us: true },
  { name: 'the Kennedy Space Center', lat: 28.573, lon: -80.649, us: true },
  { name: 'the White House', lat: 38.898, lon: -77.037, us: true },
  { name: 'Graceland', lat: 35.048, lon: -90.026, us: true },
  { name: 'the geographic center of the lower 48 states', lat: 39.833, lon: -98.583, us: true },
  { name: 'the Mall of America', lat: 44.855, lon: -93.242, us: true },
  { name: 'Denali', lat: 63.069, lon: -151.007, us: true },
  { name: 'Key West', lat: 24.555, lon: -81.78, us: true },
  { name: 'the Hoover Dam', lat: 36.016, lon: -114.737, us: true },
  { name: 'the Eiffel Tower', lat: 48.858, lon: 2.294 },
  { name: 'the Great Pyramid of Giza', lat: 29.979, lon: 31.134 },
  { name: 'the Sydney Opera House', lat: -33.857, lon: 151.215 },
  { name: 'Machu Picchu', lat: -13.163, lon: -72.545 },
  { name: 'the Taj Mahal', lat: 27.175, lon: 78.042 },
  { name: 'the North Pole', lat: 90, lon: 0 },
  { name: 'the Equator at the Galápagos', lat: 0, lon: -90.5 },
  { name: 'Stonehenge', lat: 51.179, lon: -1.826 },
  { name: 'the Colosseum', lat: 41.89, lon: 12.492 },
  { name: 'Mount Fuji', lat: 35.361, lon: 138.727 },
];

function cleanPlaceName(n: string) {
  return n
    .replace(/ (City and County|city and borough|City and Borough|urban county|unified government.*|metropolitan government.*|consolidated government.*|\(balance\)|municipality)$/i, '')
    .replace(/ (city|town|village|CDP|borough)$/i, '')
    .trim();
}

let cache: Place[] | null = null;
export function allPlaces(): Place[] {
  if (cache) return cache;
  const here = dirname(fileURLToPath(import.meta.url));
  // Works from source (server/) and from the bundled build (build/server/).
  let raw: [string, string, number, number, number][] = [];
  for (const p of [join(here, 'data/us-places.json'), join(here, '../../game/server/data/us-places.json'), join(process.cwd(), 'game/server/data/us-places.json')]) {
    try {
      raw = JSON.parse(readFileSync(p, 'utf8'));
      break;
    } catch {
      /* try next */
    }
  }
  const us: Place[] = raw.map(([name, st, lat, lon, pop], i) => {
    const short = cleanPlaceName(name);
    return { id: `u${i}`, label: `${short}, ${st}`, short, country: 'United States', region: st, lat, lon, pop };
  });
  const world: Place[] = WORLD.map(([name, country, lat, lon, pop], i) => ({ id: `w${i}`, label: `${name}, ${country}`, short: name, country, lat, lon, pop }));
  cache = [...us, ...world].sort((a, b) => b.pop - a.pop);
  byId = new Map(cache.map((p) => [p.id, p]));
  return cache;
}
let byId = new Map<string, Place>();

export function placeById(id: unknown): Place | null {
  allPlaces();
  return typeof id === 'string' ? (byId.get(id) ?? null) : null;
}

const fold = (s: string) => stripAccents(s.toLowerCase()).replace(/[^a-z0-9 ,]/g, '');

/** Prefix search: matches the start of the city name, optionally followed by state/country text. */
export function searchPlaces(q: unknown, limit = 8): { id: string; label: string }[] {
  if (typeof q !== 'string') return [];
  const query = fold(q).trim().slice(0, 60);
  if (query.length < 2) return [];
  const [cityPart, regionPart] = query.split(',').map((s) => s.trim());
  const out: { id: string; label: string }[] = [];
  for (const p of allPlaces()) {
    const label = fold(p.label);
    if (!label.startsWith(cityPart) && !fold(p.short).startsWith(cityPart)) continue;
    if (regionPart) {
      const region = fold(`${p.region ?? ''} ${STATE_NAMES[p.region ?? ''] ?? ''} ${p.country}`);
      if (!region.split(' ').some((w) => w.startsWith(regionPart)) && !region.includes(regionPart)) continue;
    }
    out.push({ id: p.id, label: p.label });
    if (out.length >= limit) break;
  }
  return out;
}

/** Great-circle distance in miles. */
export function miles(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 3958.8,
    r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r,
    dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
