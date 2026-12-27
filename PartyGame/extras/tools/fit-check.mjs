// Does everything fit? Plays every game at its smallest and largest group in real Edge, and measures each screen it passes through,
// on the TV (1920 x 1080 and 1366 x 768) and on one small phone (375 x 667). Bots fill the other seats, one of them with a long name.
//   node extras/tools/fit-check.mjs <page address> <server address> <folder for pictures> [game or game-players ...]
// Needs a server with developer tools on (ALLOW_DEV_TOOLS=1) and a page served by Vite.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const [page0, server, dir, ...only] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const SIZES = { botched: [2, 12], barelydrawn: [2, 16], kingskill: [2, 10], sayless: [3, 10], seektopia: [2, 10], whoknew: [2, 16], chain: [4, 12], sketchyalibi: [4, 12], plothand: [2, 16], factory: [4, 6, 8, 9, 12, 16], mordred: [5, 11] };
const SETTINGS = { factory: { mode: 'days', minutes: 3, matches: 3 } };
const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu'] });

/** Runs in the page. What is cut off, off the edge, or squashed. */
const measure = (phone) => {
  const W = innerWidth, H = innerHeight, floor = phone ? Infinity : H - 56, out = [], seen = new Set();
  const root = document.querySelector(phone ? '.phone-main' : '.stage-main, .results-wrap');
  if (!root) return ['no screen'];
  const say = (what, el, by) => {
    const text = (el.innerText || el.getAttribute?.('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40), cls = String(el.className?.baseVal ?? el.className).split(' ').slice(0, 2).join('.');
    const key = what + cls;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(`${what} by ${Math.round(by)}px: .${cls} "${text}"`);
  };
  for (const el of root.querySelectorAll('*')) {
    if (el.closest('svg') && el.tagName !== 'svg') continue;
    if (el.closest('.sk-map-frame, .mm-board, .confetti, .fx, .tw-world, .recap-list, .tw-sr, .ph-device, [class*=dethrone]')) continue;
    const s = getComputedStyle(el), r = el.getBoundingClientRect();
    if (!r.width || !r.height || s.visibility === 'hidden' || +s.opacity < 0.05) continue;
    // Something that scrolls on purpose is fine on a phone, but nobody can scroll the TV.
    let hidden = false, scroller = false;
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const q = getComputedStyle(p); if (+q.opacity < 0.05) hidden = true; if (/auto|scroll/.test(q.overflowY + q.overflowX)) scroller = true; }
    if (hidden) continue;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || el.matches('button, canvas, img, svg, input');
    if (own && !scroller && s.position !== 'fixed') {
      if (r.right > W + 3) say('off the right', el, r.right - W);
      if (r.left < -3) say('off the left', el, -r.left);
      if (!phone && r.bottom > floor + 3) say('under the bottom bar', el, r.bottom - floor);
      if (!phone && r.top < -3) say('off the top', el, -r.top);
    }
    if (own && s.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) say('name cut short', el, el.scrollWidth - el.clientWidth);
    if (own && !phone && r.height > 6) { const real = parseFloat(s.fontSize) * (r.height / (el.offsetHeight || r.height)); if (el.innerText && real < 11 * (W / 1920) + 0.01) say(`tiny text (${real.toFixed(1)}px), short`, el, 0); }
    if (!phone && /auto|scroll/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 4) say('needs scrolling on the TV', el, el.scrollHeight - el.clientHeight);
    if (/hidden|clip/.test(s.overflowY) && el.innerText && el.scrollHeight > el.clientHeight + 6 && !el.matches('.caption, .avatar-name') && s.webkitLineClamp === 'none') say('cut off inside its box', el, el.scrollHeight - el.clientHeight);
  }
  if (phone && document.documentElement.scrollWidth > W + 2) out.push(`page is ${document.documentElement.scrollWidth - W}px too wide`);
  return out;
};
const report = [];
async function run(game, players) {
  console.log('starting', game, players);
  const tag = `${game}-${players}`, ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } }), tv = await ctx.newPage(), errors = [];
  const hear = (p, who) => p.on('pageerror', (e) => errors.push(who + ': ' + String(e).slice(0, 160)));
  hear(tv, 'TV');
  await tv.goto(`${page0}/?server=${server}#host`);
  await tv.waitForFunction(() => /^[A-Z]{4}$/.test(document.querySelector('.join-card .code')?.textContent ?? ''), null, { timeout: 40000 });
  await tv.evaluate(async () => { const u = performance.getEntriesByType('resource').map((r) => r.name).find((n) => n.includes('/src/net.ts')); window.net = (await import(u)).getNet(); });
  const code = await tv.evaluate(() => window.net.state.snap.code);
  const pctx = await browser.newContext({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true }), ph = await pctx.newPage();
  hear(ph, 'phone');
  await ph.goto(`${page0}/?room=${code}&server=${server}`);
  await ph.getByPlaceholder('Name').fill('Maximiliana Rose');
  await ph.getByRole('button', { name: 'Join' }).click();
  await tv.waitForFunction(() => window.net.state.snap.players.length === 1, null, { timeout: 20000 });
  if (players > 1) await tv.evaluate((n) => window.net.request('dev', { cmd: 'bots', n }), players - 1);
  await tv.evaluate(async ([g, s]) => { await window.net.host('selectGame', { gameId: g }); if (s) await window.net.host('setSettings', s); await window.net.host('setGlobal', { rules: 'always' }); }, [game, SETTINGS[game]]);
  await tv.waitForTimeout(2500);
  const look = async (name) => {
    const found = {};
    for (const [w, h] of [[1920, 1080], [1366, 768]]) {
      await tv.setViewportSize({ width: w, height: h });
      await tv.waitForTimeout(w === 1920 ? 200 : 900);
      if (w === 1920) await tv.screenshot({ path: `${dir}/${tag}-${name}.jpg`, type: 'jpeg', quality: 60 });
      for (const x of await tv.evaluate(measure, false)) (found[x.replace(/ by \d+px/, '')] ??= []).push(`TV ${h}p ${x}`);
    }
    await tv.setViewportSize({ width: 1920, height: 1080 });
    await ph.screenshot({ path: `${dir}/${tag}-${name}-phone.jpg`, type: 'jpeg', quality: 60 });
    const lines = [...Object.values(found).map((v) => v[0]), ...(await ph.evaluate(measure, true)).map((x) => 'phone ' + x)];
    for (const l of lines) report.push(`${tag} ${name}: ${l}`);
  };
  await tv.evaluate(() => window.net.host('start'));
  const done = new Map(), until = Date.now() + 230000;
  while (Date.now() < until) {
    const at = await tv.evaluate(() => { const s = window.net.state.snap, v = s.view; return s.stage === 'results' ? 'results' : v ? (v.phase === 'results' ? 'round-results' : v.phase) + (v.town ? '-town' : '') + (v.tour?.step !== undefined ? v.tour.step : '') : 'none'; });
    const times = done.get(at) ?? 0;
    // The second time round there can be more on the screen (scores, bigger workshops), so look twice.
    if (times < 2 && !(times && at.startsWith('intro'))) {
      done.set(at, times + 1);
      await tv.waitForTimeout(at === 'results' ? 7500 : 3300);
      const still = await tv.evaluate(() => { const s = window.net.state.snap; return s.stage === 'results' ? 'results' : s.view?.phase === 'results' ? 'round-results' : s.view?.phase; });
      if (still === 'results' || at.startsWith(still)) await look(at + (times ? '-b' : ''));
    }
    if (at === 'results') break;
    // Seektopia only goes into a town when the seekers get there; the developer tools can put them in one.
    const jump = game === 'seektopia' && at === 'regional' && !done.has('local-town');
    await tv.evaluate((j) => (j ? window.net.request('dev', { cmd: 'game', action: 'local' }) : window.net.host('advance')).catch(() => {}), jump);
    await tv.waitForTimeout(500);
  }
  for (const e of new Set(errors)) report.push(`${tag}: ERROR ${e}`);
  console.log(tag, 'saw', [...done.keys()].join(' '));
  // A room left behind keeps its bots playing, and enough of those slow the server down.
  await tv.evaluate(async () => { await window.net.host('lobby').catch(() => {}); for (const p of window.net.state.snap.players) await window.net.host('kick', { id: p.id }).catch(() => {}); }).catch(() => {});
  await ctx.close(); await pctx.close();
}
const jobs = Object.entries(SIZES).flatMap(([g, ns]) => ns.map((n) => [g, n])).filter(([g, n]) => !only.length || only.includes(g) || only.includes(`${g}-${n}`));
await Promise.all(Array.from({ length: 3 }, async () => { for (let j; (j = jobs.shift()); ) try { await run(...j).catch(() => run(...j)); } catch (e) { report.push(`${j.join('-')}: could not finish: ${String(e).slice(0, 200)}`); } }));
report.sort();
writeFileSync(`${dir}/report.txt`, report.join('\n'));
console.log(report.length ? report.join('\n') : 'Everything fits.');
await browser.close();
process.exit(0);
