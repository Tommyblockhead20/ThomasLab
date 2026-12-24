import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium, type BrowserContext, type Page } from 'playwright-core';
import { io } from 'socket.io-client';
import { createPartyServer } from '../../game/server/app';
import { lanAddresses } from '../../game/server/lan';
import { blockDistance, routeTable, townRoute } from '../../game/shared/seektopia-atlas';
import { QUESTION_CATEGORIES } from '../../game/shared/seektopia-clues';
import { createSeektopiaDecoder } from '../../game/shared/seektopia-wire';
import type { SeektopiaView } from '../../game/shared/seektopia-view';
import type { Snapshot } from '../../game/shared/types';

async function until<T>(read: () => T | undefined | false, description: string): Promise<T> {
  const end = Date.now() + 12_000;
  while (Date.now() < end) {
    const value = read();
    if (value) return value;
    await new Promise(r => setTimeout(r, 50));
  }
  throw new Error('Timed out waiting for ' + description);
}

const staticDir = resolve('build/seektopia');
assert.ok(existsSync(resolve(staticDir, 'index.html')), 'Run the local Vite build before the browser check.');
const origins: string[] = [];
const lanHost = lanAddresses()[0] ?? '127.0.0.1';
const server = createPartyServer({ port: 0, maxRooms: 8, roomIdleMinutes: 5, allowedOrigins: origins,
  staticDir, devTools: true, seed: 27, localAtlas: true, lanHost, quiet: true });
const port = await server.listen();
const hostUrl = 'http://localhost:' + port;
const lanUrl = 'http://' + lanHost + ':' + port;
origins.push(hostUrl, lanUrl);
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
const snapshots = new Map<Page, Snapshot>();
const received = new Map<Page, Snapshot[]>();
const errors: string[] = [];
let snapshotSize: { wire: number; full: number } | undefined;
function track(page: Page) {
  received.set(page, []);
  const decode = createSeektopiaDecoder();
  page.on('pageerror', e => errors.push(e.message));
  page.on('websocket', socket => socket.on('framereceived', frame => {
    if (typeof frame.payload !== 'string' || !frame.payload.startsWith('42[')) return;
    const [name, incoming] = JSON.parse(frame.payload.slice(2));
    if (name === 'snapshot') {
      const snap = decode(incoming);
      if (!snapshotSize && incoming.role === 'screen' && incoming.view?.atlas?.spec) {
        snapshotSize = { wire: Buffer.byteLength(JSON.stringify(incoming)), full: Buffer.byteLength(JSON.stringify(snap)) };
      }
      snapshots.set(page, snap);
      received.get(page)!.push(snap);
    }
  }));
  return page;
}
const view = (page: Page) => snapshots.get(page)?.view as SeektopiaView | undefined;
async function phone(context: BrowserContext, url: string, name: string) {
  const page = track(await context.newPage());
  await page.goto(url);
  await page.getByPlaceholder('Name').fill(name);
  await page.getByRole('button', { name: 'Join', exact: true }).click();
  await until(() => snapshots.get(page)?.you?.name === name, name + ' in the lobby');
  return page;
}

async function selectPlace(page: Page, id: number) {
  await page.locator(`svg.sk-map [data-site="${id}"]`).first().tap();
}

async function chooseWalk(page: Page, name: string) {
  const button = page.getByRole('button', { name, exact: true });
  if (!(await button.isVisible())) await page.locator('.sk-travel-options summary').click();
  await button.click();
}

try {
  browser = await chromium.launch({
    executablePath: process.env.SEEKTOPIA_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    headless: true, args: ['--no-first-run', '--disable-gpu'],
  });
  console.log('Opened Edge against ' + hostUrl);
  const host = track(await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }));
  host.setDefaultTimeout(12_000);
  await host.goto(hostUrl + '/party/#host');
  const lobby = await until(() => snapshots.get(host), 'host lobby');
  assert.equal(lobby.gameId, 'seektopia');
  assert.equal(lobby.maxPlayers, 6);
  await host.getByRole('img', { name: 'QR code for ' + lanUrl + '/party/?room=' + lobby.code }).waitFor();
  const join = await host.locator('.join-url a').getAttribute('href');
  assert.equal(join, lanUrl + '/party/?room=' + lobby.code);
  const contexts = await Promise.all(['Anna', 'Bram', 'Clio'].map(() => browser!.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })));
  const players = await Promise.all(contexts.map((context, i) => phone(context, join!, ['Anna', 'Bram', 'Clio'][i])));
  console.log('Three phone contexts joined ' + lanUrl);
  for (const viewport of [{ width: 1280, height: 720 }, { width: 1920, height: 1011 }]) {
    await host.setViewportSize(viewport);
    await host.waitForFunction(() => {
      const panel = document.querySelector<HTMLElement>('.spotlight');
      const body = panel?.querySelector<HTMLElement>('.spot-body');
      return panel && body && body.querySelector('.spot-actions') && body.offsetTop >= 0 && body.offsetTop + body.offsetHeight <= panel.clientHeight;
    });
  }
  await host.setViewportSize({ width: 1440, height: 900 });
  const secondHost = track(await browser.newPage());
  await secondHost.goto(hostUrl + '/party/#host');
  const secondRoom = await until(() => snapshots.get(secondHost), 'independent room');
  assert.notEqual(lobby.code, secondRoom.code);
  await host.getByRole('button', { name: 'Start Seektopia', exact: true }).click({ force: true });
  const planning = await until(() => view(host)?.phase === 'planning' && view(host), 'first planning phase');
  const firstHider = players.find(page => snapshots.get(page)?.you?.id === planning.hider)!;
  const firstSeeker = players.find(page => page !== firstHider)!;
  const privatePlan = await until(() => view(firstHider)?.private, 'private route preview');
  await firstHider.getByRole('button', { name: 'Open map', exact: true }).click();
  await selectPlace(firstHider, privatePlan.reachable[0]);
  await firstHider.locator('.sk-plans').first().waitFor();
  assert.equal(await firstHider.locator('.sk-plans button').count(), 0, 'Route previews cannot dispatch the hider');
  await firstSeeker.getByRole('dialog', { name: 'You’re seeking' }).waitFor();
  const questionWall = host.getByRole('region', { name: 'Round questions' });
  await questionWall.waitFor();
  assert.equal(await questionWall.locator('[data-question]').count(), view(host)!.pool.length);
  assert.deepEqual(await questionWall.locator('[data-question]').evaluateAll(rows => rows.map(row => row.getAttribute('data-question'))),
    QUESTION_CATEGORIES.flatMap(category => view(host)!.pool.filter(q => q.category === category).map(q => q.id)));
  await questionWall.getByRole('heading', { name: 'Routes' }).waitFor();
  await host.getByText('Coach road', { exact: true }).waitFor();
  assert.equal(await host.locator('[data-line$="-rail"]').count(), 3);
  assert.equal(await host.locator('[data-line="mirror-wren-canal"], [data-line="cross-canal"]').count(), 2);
  assert.equal(await host.locator('[data-line="post-road"], [data-line$="-coach"]').count(), 5);
  await host.locator('[data-transit="train"]').first().waitFor();
  await host.locator('[data-transit="ferry"]').first().waitFor();
  await host.locator('[data-transit="canal"]').first().waitFor();
  const leftbound = host.locator('[data-transit="train"] [data-facing="left"]').first();
  await leftbound.waitFor();
  const pose = await leftbound.getAttribute('transform');
  const mirror = pose?.match(/rotate\(([-.\d]+)\) scale\(([-.\d]+) ([-.\d]+)\)/);
  assert.ok(mirror && Math.abs(Number(mirror[1])) <= 90 && Number(mirror[2]) < 0 && Number(mirror[3]) > 0);
  const initialOrbits = await host.locator('[data-transit]').evaluateAll(list => list.map(vehicle => vehicle.getAttribute('style')).join('/'));
  await host.waitForFunction(previous => [...document.querySelectorAll('[data-transit]')].map(vehicle => vehicle.getAttribute('style')).join('/') !== previous, initialOrbits);
  assert.equal(snapshots.get(secondHost)!.players.length, 0);
  assert.equal(snapshots.get(secondHost)!.stage, 'lobby');
  await host.getByRole('button', { name: /Dev$/ }).click();
  await host.getByLabel('Clock', { exact: true }).selectOption('10');
  await host.getByRole('button', { name: 'Close', exact: true }).click();
  const roles = new Set<string>();

  for (let round = 1; round <= 3; round++) {
    const opening = await until(() => view(host)?.round === round && view(host)?.phase === 'hiding' && view(host), 'round ' + round + ' hiding');
    roles.add(opening.hider);
    console.log('Playing round ' + round);
    const hider = players.find(page => snapshots.get(page)?.you?.id === opening.hider)!;
    const seekers = players.filter(page => page !== hider);
    const secret = await until(() => view(hider)?.private, 'hider’s private view');
    for (const page of players) {
      await page.locator('.sk-role').waitFor({ state: 'hidden' });
      assert.ok(await page.getByRole('heading', { name: 'Head start', exact: true }).isVisible());
    }
    if (round === 1) {
      const vip = players.find(page => snapshots.get(page)?.canHost)!;
      await vip.getByRole('button', { name: 'Add 10 seconds' }).click();
      await until(() => view(host)?.deadline === opening.deadline! + 10, 'VIP extends the head start');
      await hider.locator('[data-transit="train"]').first().waitFor();
      await hider.locator('[data-transit="canal"]').first().waitFor();
      const cars = await hider.locator('[data-transit]').evaluateAll(list => list.map(vehicle => vehicle.getAttribute('style')).join('/'));
      await hider.waitForFunction(previous => [...document.querySelectorAll('[data-transit]')].map(vehicle => vehicle.getAttribute('style')).join('/') !== previous, cars);
    }
    const walk = routeTable(opening.atlas, opening.position, 'walk', opening.speed);
    const target = secret.reachable.find(id => {
      const path = walk(id, opening.now);
      return path && path.arrive - path.depart < 27;
    })!;
    assert.ok(target !== undefined);
    await selectPlace(hider, target);
    await chooseWalk(hider, 'Walk');
    const townName = opening.atlas.cells[target].name;
    const hideButton = hider.getByRole('button', { name: 'Hide in ' + townName, exact: true });
    await hideButton.click();
    await until(() => view(hider)?.private?.locked, 'locked hiding zone');
    if (round === 1) {
      await hider.getByRole('button', { name: 'Leave ' + townName, exact: true }).click();
      await until(() => view(hider)?.private?.town === null && view(hider)?.private?.hiddenAt === target, 'hider returns to the regional map');
      await hideButton.click();
      await until(() => view(hider)?.private?.locked, 'hider chooses a town again');
    }
    assert.equal(view(host)?.position, opening.position);
    assert.equal(view(host)?.town, undefined);
    assert.ok(seekers.every(page => !view(page)?.private));
    await host.getByRole('button', { name: /Dev$/ }).click();
    await host.getByRole('button', { name: 'Jump to regional' }).click();
    await host.getByRole('button', { name: 'Close', exact: true }).click();
    await until(() => view(host)?.phase === 'regional', 'regional search');
    await until(() => view(hider)?.phase === 'regional', 'private town exploration');
    const town = view(hider)!.private!.town!;
    const spot = town.blocks.find(b => b.hiding && blockDistance(b, town.blocks[town.entrance]) === 1 && townRoute(town, town.entrance, b.id, 0, 1)?.legs.length === 1)!;
    await selectPlace(hider, spot.id);
    await hider.getByRole('button', { name: /^Walk there/ }).click();
    await until(() => view(hider)?.private?.exploring === spot.id, 'hider reaches a hiding spot');

    if (round === 1) {
      const clientId = snapshots.get(hider)!.you!.id;
      const session = await hider.evaluate(() => JSON.parse(localStorage.getItem('rumpus:session')!));
      const client = io(lanUrl, { transports: ['websocket'], forceNew: true, reconnection: false });
      try {
        await new Promise<void>((resolve, reject) => { client.once('connect', resolve); client.once('connect_error', reject); });
        const badResume = await client.timeout(2500).emitWithAck('room:resume', { ...session, token: 'wrong' });
        assert.equal(badResume.ok, false);
        const unauth = await client.timeout(2500).emitWithAck('dev', { cmd: 'debug' });
        assert.equal(unauth.ok, false);
      } finally { client.disconnect(); }
      snapshots.delete(hider);
      await hider.reload();
      await until(() => snapshots.get(hider)?.you?.id === clientId && view(hider)?.private?.exploring === spot.id, 'hider resumes the same private seat');
      const room = server.rooms.get(lobby.code)!;
      room.game?.devAction?.('card', 'limit');
      room.publish();
      await hider.getByRole('button', { name: /^Hand\b/ }).click();
      await hider.locator('.sk-card').filter({ hasText: 'Double-Lined Coat' }).click({ position: { x: 20, y: 32 } });
      await hider.getByRole('button', { name: 'Play this card', exact: true }).click();
      await until(() => view(hider)?.private?.handLimit === 7, 'whole card selects a playable power-up');
      for (const page of seekers) await page.getByRole('button', { name: 'Questions', exact: true }).click();
      const question = view(seekers[0])!.pool.find(q => q.rule === 'within')!;
      const button = 'Vote to ask: ' + question.text;
      await seekers[0].getByRole('button', { name: button, exact: true }).click();
      await until(() => view(host)?.proposals.question.some(p => p.voters.length === 1), 'one vote on TV');
      assert.equal(view(host)?.pending, null);
      const quickVote = seekers[1].getByRole('button', { name: 'Vote: ' + question.text, exact: true });
      await quickVote.waitFor();
      const quickBounds = await quickVote.boundingBox();
      assert.ok(quickBounds && quickBounds.y + quickBounds.height <= 844, 'An active vote is visible without scrolling the phone');
      await quickVote.click();
      await until(() => view(host)?.clues.some(c => c.question === question.text), 'answer on TV');
      assert.equal(view(host)?.uses[question.id], 1);
      assert.ok(view(hider)?.private?.draw || view(hider)?.private?.hand.length);
      for (const page of seekers) await page.getByRole('button', { name: 'Map', exact: true }).click();
      const phone = seekers[0];
      await phone.getByRole('button', { name: 'Cross off', exact: true }).click();
      const marked = phone.locator(`svg.sk-map [data-site="${target}"]`);
      await selectPlace(phone, target);
      await until(async () => await marked.getAttribute('data-crossed') === 'suspected', 'the first cross is suspected');
      const confirmed = phone.getByRole('button', { name: 'Confirmed no', exact: true });
      if (await confirmed.count()) {
        await confirmed.click();
        await selectPlace(phone, target);
        await until(async () => await marked.getAttribute('data-crossed') === 'confirmed', 'the second cross confirms the mark');
      }
      await selectPlace(phone, target);
      await until(async () => await marked.getAttribute('data-crossed') === null, 'a second tap erases the cross');
      await phone.getByRole('button', { name: 'Done crossing off', exact: true }).click();
      await host.evaluate(() => window.scrollTo(0, 0));
      await host.screenshot({ path: resolve('build/seektopia-tv-preview.png') });
      await seekers[0].screenshot({ path: resolve('build/seektopia-phone-preview.png') });
    }

    for (const page of seekers) {
      await selectPlace(page, target);
      await chooseWalk(page, 'Vote to walk');
    }
    await until(() => view(host)?.phase === 'regional' && view(host)?.position === target && !view(host)?.travel, 'arrival outside the town');
    const entry = 'Vote to enter ' + town.name;
    await seekers[0].getByRole('button', { name: entry, exact: true }).click();
    await until(() => view(host)?.proposals.move.some(p => p.decision.kind === 'enter' && p.voters.length === 1), 'first town entry vote');
    assert.equal(view(host)?.phase, 'regional');
    await seekers[1].getByRole('button', { name: entry, exact: true }).click();
    await until(() => view(host)?.phase === 'local', 'town entry by majority vote');
    assert.equal(view(host)?.town?.name, town.name);
    assert.equal(await questionWall.locator('[data-question]').count(), view(host)!.pool.length);
    for (const page of seekers) {
      await selectPlace(page, spot.id);
      const bounds = await page.locator('.sk-map-action button').boundingBox();
      assert.ok(bounds && bounds.y >= 0 && bounds.y + bounds.height < 844, 'Local travel vote fits the phone');
      await chooseWalk(page, 'Vote to walk there');
    }
    await until(() => view(host)?.phase === 'reveal' || snapshots.get(host)?.stage === 'results', 'hider discovery');
    const reveal = received.get(host)!.slice().reverse().find(s => s.view?.phase === 'reveal' && s.view.round === round)!;
    assert.equal(reveal.view.result.spot, spot.name);
    assert.equal(reveal.view.result.found, true);
  }
  assert.equal(roles.size, 3);
  const result = await until(() => snapshots.get(host)?.results ?? undefined, 'final standings');
  assert.equal(result.standings.length, 3);
  await host.getByText(result.headline, { exact: true }).waitFor();
  for (const snap of received.get(host)!) assert.equal(snap.view?.private, undefined);
  for (const page of players) for (const snap of received.get(page)!)
    if (snap.view?.hider !== snap.you?.id) assert.equal(snap.view?.private, undefined);
  assert.deepEqual(errors, []);
  assert.ok(snapshotSize && snapshotSize.wire < snapshotSize.full / 10);
  console.log('Sample host snapshot: ' + snapshotSize.full + ' bytes with full geometry, ' + snapshotSize.wire + ' bytes on the wire.');
  console.log('Seektopia Edge smoke test passed: host, three phone browsers via LAN URL, isolated rooms, rejected foreign seat token, reconnect, majority votes for town entry, discovery by movement, and final standings.');
} finally {
  await browser?.close();
  await server.close();
}
