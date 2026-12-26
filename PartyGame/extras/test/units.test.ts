import { test } from 'node:test';
import assert from 'node:assert/strict';
import { far, length, tall, weight } from '../../game/shared/units';
import { BANK, answerText, describeMiss, hiloQuestion, inUnits, type KQuestion } from '../../game/shared/kingskill-rules';
import { STEPS, TOPICS, deal, type Level } from '../../game/shared/king-of-the-skill/runs';
import { Rng } from '../../game/shared/rng';
import { Room } from '../../game/server/framework/room';

test('imperial unless metric is asked for', () => {
  assert.equal(far(1265, undefined), '1,265 miles');
  assert.equal(far(1265, 'metric'), '2,036 km');
  assert.equal(tall(175, undefined), '5′9″');
  assert.equal(tall(175, 'metric'), '175 cm');
  assert.equal(length(46, 'imperial'), '151 ft');
  assert.equal(weight(145, undefined), '5.1 oz');
  const room = new Room('TEST', { emitTo() {} } as any, false, 1);
  assert.equal(room.global.units, 'imperial');
  room.host('setGlobal', { units: 'metric' });
  assert.equal(room.global.units, 'metric');
  room.host('setGlobal', { units: 'cubits' });
  assert.equal(room.global.units, 'metric');
  room.dispose();
});

test('questions kept in both units ask the same thing, and answers stay in range', () => {
  const FACTOR: Record<string, number> = { 'meters>feet': 3.2808, 'kilometers>miles': 0.62137, 'thousand km/s>thousand miles per second': 0.62137, 'million kilometers>million miles': 0.62137, 'thousand kilometers>thousand miles': 0.62137, 'millimeters>inches': 0.03937, 'centimeters>inches': 1, 'square centimeters>square inches': 1 };
  let n = 0;
  for (const q of Object.values(BANK).flat()) {
    const si = inUnits(q, 'metric') as any, us = inUnits(q, undefined) as any;
    assert.ok(!('imperial' in si) && !('imperial' in us));
    if (!(q as any).imperial) { assert.deepEqual(si, us); continue; }
    n++;
    assert.equal(us.id, si.id);
    assert.doesNotMatch(us.q, /\b(cm|km|kilomet|centimet|millimet|meters|Celsius)/, us.q);
    if (us.type !== 'closest') continue;
    assert.ok(us.answer > us.min && us.answer < us.max, us.id);
    const want = us.unit === 'degrees Fahrenheit' ? si.answer * 1.8 + 32 : si.answer * FACTOR[`${si.unit}>${us.unit}`];
    // The metric answers are themselves rounded, one of them (the whale) to the nearest ten.
    assert.ok(Math.abs(us.answer / want - 1) < 0.13, `${us.id}: ${us.answer} for ${want}`);
    assert.match(answerText(us as KQuestion), new RegExp(us.unit));
  }
  assert.equal(n, 12);
  const pin = Object.values(BANK).flat().find((q) => q.type === 'closest' && q.kind === 'location') as any;
  assert.match(describeMiss(pin, { lat: pin.answer.lat + 3, lng: pin.answer.lng }), /miles off$/);
  assert.match(describeMiss(pin, { lat: pin.answer.lat + 3, lng: pin.answer.lng }, 'metric'), /km off$/);
});

test('higher or lower never shows two neighbors as the same number, in either unit', () => {
  for (const t of TOPICS) for (const u of ['imperial', 'metric'] as const) for (const l of (Object.keys(STEPS) as Level[]).filter((x) => t.gaps[x])) {
    const r = new Rng(11);
    for (let i = 0; i < 60; i++) {
      const items = hiloQuestion(deal(t, l, r)!, l, u).items;
      for (let k = 0; k < items.length; k++) {
        assert.doesNotMatch(items[k].text, /NaN|undefined/);
        if (k) assert.notEqual(items[k].text, items[k - 1].text, `${t.id} ${u}: ${items[k - 1].name}, ${items[k].name}`);
      }
    }
  }
});
