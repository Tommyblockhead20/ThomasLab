import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { chromium, type Locator } from 'playwright-core';
import { createPartyServer } from '../../game/server/app';
import type { BarelyDrawn } from '../../game/server/games/barelydrawn';

const allowedOrigins: string[] = [];
const server = createPartyServer({ port: 0, maxRooms: 3, roomIdleMinutes: 5, allowedOrigins,
  staticDir: resolve('build/seektopia'), quiet: true, devTools: true, seed: 27 });
const origin = 'http://localhost:' + await server.listen();
allowedOrigins.push(origin);

const browser = await chromium.launch({
  executablePath: process.env.SEEKTOPIA_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  headless: true, args: ['--no-first-run', '--disable-gpu'],
});
const heights = Array.from({ length: 10 }, (_, i) => .12 + i * .082);
const stableCanvas = { content: '.scene, .scene * { animation: none !important; transition: none !important; }' };
async function draw(canvas: Locator, row: number, release = true) {
  const box = await canvas.boundingBox();
  assert.ok(box);
  const { mouse } = canvas.page();
  const y = box.y + box.height * heights[row];
  await mouse.move(box.x + box.width * .35, y);
  await mouse.down();
  await mouse.move(box.x + box.width * .65, y, { steps: 6 });
  if (release) await mouse.up();
}
async function visibleLines(canvas: Locator) {
  return canvas.evaluate((el: HTMLCanvasElement, rows) => {
    const ctx = el.getContext('2d')!;
    return rows.filter(y => {
      const sample = ctx.getImageData(el.width / 2, Math.round(y * el.height) - 4, 1, 9).data;
      return sample.some((channel, i) => i % 4 === 0 && channel < 100);
    }).length;
  }, heights);
}
async function until(read: () => boolean | Promise<boolean>, label: string) {
  for (let i = 0; i < 75; i++) {
    if (await read()) return;
    await new Promise(r => setTimeout(r, 120));
  }
  throw new Error('Timed out waiting for ' + label);
}

try {
  for (const mode of ['classic', 'live'] as const) {
    const host = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    await host.goto(origin + '/party/#host');
    const join = await host.locator('.join-url a').getAttribute('href');
    assert.ok(join);
    const room = [...server.rooms.values()].at(-1)!;
    room.host('selectGame', { gameId: 'barelydrawn' });
    room.host('setSettings', { mode });
    let phone = await browser.newPage({ viewport: { width: 480, height: 940 }, reducedMotion: 'reduce' });
    let strokeMessages = 0;
    let droppedAck: string | undefined;
    if (mode === 'classic') await phone.routeWebSocket(/socket\.io/, ws => {
      const target = ws.connectToServer();
      ws.onMessage(message => {
        const packet = String(message).match(/^42(\d+)\["act",(.*)\]$/);
        if (packet && JSON.parse(packet[2]).type === 'pad:stroke') {
          strokeMessages++;
          if (strokeMessages === 4) droppedAck = packet[1];
          if (strokeMessages === 8) return;
        }
        target.send(message);
      });
      target.onMessage(message => {
        if (droppedAck && String(message).startsWith('43' + droppedAck + '[')) {
          droppedAck = undefined;
          return;
        }
        ws.send(message);
      });
    });
    await phone.goto(join);
    await phone.addStyleTag(stableCanvas);
    await phone.getByPlaceholder('Name').fill('Artist');
    await phone.getByRole('button', { name: 'Join', exact: true }).click();
    await until(() => [...room.players.values()].some(p => p.name === 'Artist'), 'artist joins');
    const phones = new Map([['Artist', phone]]);
    for (const name of ['Guessing', 'Waiting']) {
      const guest = await browser.newPage({ viewport: { width: 480, height: 940 }, reducedMotion: 'reduce' });
      await guest.goto(join);
      await guest.addStyleTag(stableCanvas);
      await guest.getByPlaceholder('Name').fill(name);
      await guest.getByRole('button', { name: 'Join', exact: true }).click();
      await until(() => [...room.players.values()].some(p => p.name === name), name + ' joins');
      phones.set(name, guest);
    }
    room.host('start', undefined);
    const game = room.game as BarelyDrawn;
    const drawPhase = mode === 'live' ? 'liveDraw' : 'draw';
    for (let i = 0; i < 6 && game.phase !== drawPhase; i++) room.host('advance', undefined);
    assert.equal(game.phase, drawPhase);
    const artist = mode === 'live' ? room.players.get(game.entries[0].artist)! : [...room.players.values()].find(p => p.name === 'Artist')!;
    phone = phones.get(artist.name)!;
    const pad = mode === 'live' ? game.entries[0].pad : game.pads.get(artist.id)!;
    const canvas = phone.locator('.pad-canvas');
    const done = phone.getByRole('button', { name: "I'm done", exact: true });
    await until(async () => await done.count() > 0 && await done.isEnabled(), 'pad loads');
    for (let i = 0; i < 5; i++) await draw(canvas, i);
    await until(() => room.pads.get(pad)!.strokes.length === 5, 'the first five strokes save');

    if (mode === 'classic') {
      await phone.reload();
      await phone.addStyleTag(stableCanvas);
      await until(async () => await done.count() > 0 && await done.isEnabled(), 'artist rejoins their pad');
      await until(async () => await visibleLines(canvas) === 5, 'five saved strokes return after reloading');
      for (let i = 5; i < 10; i++) await draw(canvas, i);
      await done.click();
      await until(() => room.pads.get(pad)!.done, 'all pending strokes save before submit');
      assert.ok(strokeMessages >= 12, 'each dropped packet was retried');
      room.host('advance', undefined);
    } else {
      const liveDrawing = host.locator('.bd-art canvas').first();
      await until(async () => await visibleLines(liveDrawing) === 5, 'first five strokes on live host');
      for (let i = 5; i < 9; i++) await draw(canvas, i);
      await until(async () => await visibleLines(liveDrawing) === 9, 'later strokes on live host');
      const remaining = room.scheduler.phaseView()!.endsAt - Date.now();
      room.scheduler.extendPhase(1500 - remaining);
      room.publish();
      await draw(canvas, 9, false);
      await until(() => room.pads.get(pad)!.done, 'drawing locks at the timer');
      await phone.mouse.up();
    }

    assert.equal(room.pads.get(pad)!.strokes.length, 10);
    assert.equal(game.phase, mode === 'classic' ? 'guess' : 'liveGuess');
    const shown = host.locator('.bd-art canvas').first();
    await until(async () => await visibleLines(shown) === 10, 'all ten lines are visible before the answer reveal');
    console.log(mode + ': all ten lines saved and visible during guessing');
    await Promise.all([...phones.values()].map(page => page.close()));
    await host.close();
  }
} finally {
  await browser.close();
  await server.close();
}
