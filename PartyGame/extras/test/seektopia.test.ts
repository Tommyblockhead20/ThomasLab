import assert from 'node:assert/strict';
import test from 'node:test';
import { applyPace, defaultSettings } from '../../game/shared/games';
import { blockDistance, footOnlyPasses, hexDistance, isLand, makeAtlas, makeTown, MAX_TRANSIT_APPROACHES, MODES, routeTable, serviceLegs, servicePhase,
  settlementRhyme, townRoute, transitInfrastructure, type Mode, type Town } from '../../game/shared/seektopia-atlas';
import { answer, answerOptions, LOCAL_QUESTIONS, makePool, makeSketch, makePhoto, photoCrops, photoMatches, PHOTO_KINDS, quietCrop, validCrop, questionDraw, questionReference, QUESTION_CATEGORIES, REGIONAL_QUESTIONS } from '../../game/shared/seektopia-clues';
import { createSeektopiaDecoder, packSeektopiaSnapshot } from '../../game/shared/seektopia-wire';
import { curvePosition, makeCartography } from '../../game/src/games/seektopia/atlas-geometry';
import type { Snapshot } from '../../game/shared/types';
import { CURSES } from '../../game/shared/seektopia-cards';
import { Rng } from '../../game/shared/rng';
import type { Decision } from '../../game/shared/seektopia-view';
import type { FinishInfo } from '../../game/server/framework/game';
import { Pads } from '../../game/server/framework/pads';
import { Seektopia } from '../../game/server/games/seektopia';

function fixture(players = 3, overrides: Record<string, unknown> = {}, withPlanning = false) {
  let clock = 0;
  let step: () => void = () => {};
  let finish: FinishInfo | undefined;
  const ids = ['A', 'B', 'C', 'D', 'E', 'F'].slice(0, players);
  const scores = new Map<string, number>();
  const game = new Seektopia({
    settings: { ...defaultSettings('seektopia'), atlasSeed: 27, travel: 1, hidingTime: 120, ...overrides },
    global: { timerScale: 1, rating: 'family', botSpeed: 'normal' },
    rng: new Rng(69), ids: () => ids, activeIds: () => ids, name: (id: string) => id, forcedRoles: { A: 'hider' },
    now: () => clock * 1000, after: (_ms: number, fn: () => void) => { step = fn; return () => {}; },
    scores, addScore: (id: string, score: number) => scores.set(id, score), finish: (info: FinishInfo) => { finish = info; }, update: () => {},
    isBot: () => false, timer: () => {}, fixedTimer: () => {}, clearTimer: () => {}, narrate: () => {}, sfx: () => {},
    pads: new Pads(() => {}), profiles: new Map(), forcedTeams: {}, teamHistory: new Map(), used: () => new Set(),
  });
  if (!withPlanning) game.devAction('hiding', null);
  return {
    game, get finish() { return finish; },
    at: (absolute: number) => { clock = Math.max(clock, absolute + .001); step(); },
    advance: (delta: number) => { clock += delta; step(); },
    leave: (id: string) => { ids.splice(ids.indexOf(id), 1); game.onLeave(id); },
    hider: () => game.playerView(game.screenView().hider).private!,
    vote: (decision: Decision) => { for (const id of game.screenView().seekers.slice(0, game.screenView().needed)) game.action(id, 'vote', decision); },
  };
}

test('seeded atlases connect land, hiding towns, and all seven transport modes', () => {
  const previousCounts = [442, 345, 247, 176, 126];
  for (const seed of [27, 91, 185, 409, 92, 780, 11]) for (let players = 2; players <= 6; players++) {
    const atlas = makeAtlas(seed, players);
    const ground = atlas.cells.filter(isLand);
    const hiding = ground.filter(c => c.eligible);
    assert.ok(atlas.cells.length >= previousCounts[players - 2] * 1.5 && atlas.cells.length <= 730);
    assert.ok(hiding.length / ground.length >= .24 && hiding.length / ground.length <= .36);
    assert.deepEqual(makeAtlas(seed, players), atlas);
    const walk = routeTable(atlas, atlas.start, 'walk', 1);
    assert.ok(ground.every(c => c.id === atlas.start || walk(c.id, 0)), 'All land reachable via marked crossings');
    const ride = routeTable(atlas, atlas.start, 'horse', 1);
    assert.ok(ground.every(c => c.id === atlas.start || !c.tags.includes('stable') || ride(c.id, 0)), 'All stables lead to usable riding roads');
    for (const { mode, nodes } of atlas.corridors) {
      assert.equal(nodes.length, new Set(nodes).size, mode + ' should not backtrack');
      for (let i = 1; i < nodes.length; i++) assert.equal(hexDistance(atlas.cells[nodes[i - 1]], atlas.cells[nodes[i]]), 1, mode + ' should never jump across the map');
    }
    const canals = atlas.corridors.filter(c => c.mode === 'canal');
    const rail = atlas.corridors.filter(c => c.mode === 'train');
    assert.equal(canals.length, 2);
    assert.equal(rail.length, 6);
    assert.equal(atlas.corridors.filter(c => c.mode === 'coach').length, 5);
    const approaches = atlas.cells.map(() => new Set<string>());
    for (const link of atlas.links) for (const mode of link.modes) {
      const kind = transitInfrastructure(mode);
      if (!kind) continue;
      approaches[link.a].add(kind + '/' + link.b);
      approaches[link.b].add(kind + '/' + link.a);
    }
    assert.ok(approaches.every(gate => gate.size <= MAX_TRANSIT_APPROACHES), 'Shared services count once toward the physical approach cap');
    for (const legs of approaches) for (const leg of legs) {
      const [kind, neighbor] = leg.split('/');
      for (const other of legs) {
        const [otherKind, otherNeighbor] = other.split('/');
        if (kind === otherKind) assert.ok(!approaches[Number(neighbor)].has(kind + '/' + otherNeighbor), 'No one-hex bypasses across the same infrastructure');
      }
    }
    assert.ok(canals.every(canal => canal.nodes.every(id => isLand(atlas.cells[id]) && atlas.cells[id].tags.includes('canal'))));
    assert.ok(canals.every(canal => canal.stops.length >= 5 && canal.stops.includes(atlas.start)));
    const mirror = canals.find(c => c.id === 'mirror-wren-canal')!;
    const cross = canals.find(c => c.id === 'cross-canal')!;
    const river = atlas.corridors.find(c => c.mode === 'row')!;
    assert.deepEqual(mirror.nodes.slice(-3), river.nodes.slice(-3), 'The canal joins the river before the final landing');
    assert.ok(mirror.stops.filter(stop => river.nodes.includes(stop)).every(stop => river.stops.includes(stop)),
      'The canal uses established river landings');
    const valley = atlas.corridors.find(c => c.id === 'valley-rail')!;
    const upland = atlas.corridors.find(c => c.id === 'upland-rail')!;
    const junction = upland.nodes.at(-1)!;
    assert.notEqual(junction, atlas.start, 'Upland meets the valley away from the start city');
    assert.ok(valley.stops.includes(junction) && atlas.cells[junction].tags.includes('rail-interchange'), 'Upland changes onto the valley line');
    assert.ok(atlas.corridors.filter(c => c.mode === 'coach' && c.stops.includes(atlas.start)).length <= 1, 'At most one coach (small maps) leaves from the start city');
    assert.ok(mirror.nodes.filter(id => cross.nodes.includes(id)).length >= 3, 'Canals share a reach through the hub');
    for (const [line, other] of [[mirror, cross], [cross, mirror], [mirror, river], [cross, river]]) {
      let streak = 0;
      for (const id of line.nodes) {
        const near = !other.nodes.includes(id) && other.nodes.some(otherId => hexDistance(atlas.cells[id], atlas.cells[otherId]) === 1);
        streak = near ? streak + 1 : 0;
        assert.ok(streak < 6, 'Waterways split into distinct corridors after sharing or crossing');
      }
    }
    const riverStop = mirror.stops.at(-1)!;
    assert.ok(atlas.cells[riverStop].tags.includes('river'));
    const through = routeTable(atlas, mirror.stops[0], 'canal', 1)(riverStop, 0);
    assert.ok(through?.legs.some(leg => leg.to === atlas.start && leg.stop), 'The Mirror–Wren Canal runs through the city');
    const rim = atlas.corridors.find(c => c.id === 'west-rim-coach')!;
    assert.ok(rim.nodes.every(id => atlas.cells[id].x < atlas.width / 3));
    for (const line of ['post-road', 'valley-rail', 'west-coach']) {
      assert.ok(rim.stops.includes(atlas.corridors.find(c => c.id === line)!.nodes[0]));
    }
    assert.ok(ground.some(c => c.biome === 'lakefront') && ground.some(c => c.biome === 'coastal'));
    assert.ok(new Set(atlas.cells.map(c => c.biome)).size >= 9);
    assert.ok(atlas.corridors.find(c => c.mode === 'ferry')!.nodes.some(id => atlas.cells[id].biome === 'sea'));
    const pool = makePool(REGIONAL_QUESTIONS, atlas.cells, hiding, atlas.cells[atlas.start], hexDistance, 18, new Rng(seed));
    assert.ok(pool.length >= 16 && pool.length <= 18);
    assert.ok(['Terrain', 'Routes', 'Places'].every(category => pool.some(q => q.category === category)));
    assert.ok(pool.filter(q => q.rule === 'within').length <= 1, 'A round never has overlapping radius questions');
    assert.ok(QUESTION_CATEGORIES.every(category => pool.filter(q => q.category === category).length <= 4));
    for (const mode of Object.keys(MODES) as Mode[]) {
      const eligible = atlas.links.filter(l => l.modes.includes(mode));
      assert.ok(eligible.length, mode);
      const originIds = [...new Set(eligible.flatMap(l => [l.a, l.b]))];
      const route = originIds.some(from => {
        const table = routeTable(atlas, from, mode, 1);
        return originIds.some(to => table(to, 3.5));
      });
      assert.ok(route, 'A trip can actually be booked for ' + mode);
    }
    for (const c of hiding.slice(0, 8)) {
      const town = makeTown(atlas, c);
      const spots = town.blocks.filter(b => b.hiding);
      assert.ok(spots.length >= 10 && spots.length <= 79);
      assert.ok(town.blocks.every(b => b.id === town.entrance || townRoute(town, town.entrance, b.id, 0, 1)));
      assert.equal(town.blocks[town.center].kind, 'square');
      assert.equal(c.counts?.square, town.blocks.filter(b => b.kind === 'square').length);
      const mainRoute = townRoute({ ...town, links: town.links.filter(link => link.street === 'main') }, town.entrance, town.center, 0, 1);
      assert.ok(mainRoute, 'The main street links the gate and civic center');
      assert.ok(town.links.some(link => link.street === 'lane'));
      assert.ok(town.blocks.filter(b => b.kind === 'dock' || b.kind === 'port').every(b => b.y === town.height - 1));
    }
  }
  assert.ok(REGIONAL_QUESTIONS.length >= 45 && LOCAL_QUESTIONS.length >= 25 && CURSES.length >= 25);
  const categoryCurses = CURSES.flatMap(curse => curse.effect.type === 'block-category' ? [curse.effect.category] : []);
  assert.equal(categoryCurses.length, new Set(categoryCurses).size);
  assert.equal(QUESTION_CATEGORIES.length, 5);
  for (const category of QUESTION_CATEGORIES) {
    const bank = new Map([...REGIONAL_QUESTIONS, ...LOCAL_QUESTIONS].filter(q => q.category === category).map(q => [q.id, q]));
    assert.ok(bank.size >= 10, category);
    assert.ok([...bank.values()].filter(q => q.shared).length >= 3, category);
    assert.equal(new Set([...bank.values()].map(questionDraw)).size, 1, category);
  }
  assert.ok([...REGIONAL_QUESTIONS, ...LOCAL_QUESTIONS].every(q => q.text.endsWith('?') &&
    q.text.trim().split(/\s+/).length <= 10 &&
    (q.rule === 'tentacle' ? /^Which\b/.test(q.text) : !/^(what|which|how|sketch)\b/i.test(q.text))));
});

test('when a hider leaves before reveal, the next seated hider can start', () => {
  const f = fixture(3);
  const opening = f.game.screenView();
  assert.equal(opening.hider, 'A');
  f.leave('A');
  const next = f.game.screenView();
  assert.equal(next.phase, 'planning');
  assert.equal(next.round, opening.round + 1);
  assert.notEqual(next.hider, 'A');
  assert.equal(f.game.playerView(next.hider).private?.hiddenAt, opening.position);
});

test('the expanded regional menu reaches 28 eligible questions on preset atlases', () => {
  for (const seed of [27, 91, 185]) {
    const atlas = makeAtlas(seed, 3);
    const pool = makePool(REGIONAL_QUESTIONS, atlas.cells, atlas.cells.filter(c => c.eligible && c.id !== atlas.start), atlas.cells[atlas.start], hexDistance, 28, new Rng(seed));
    assert.equal(pool.length, 28);
  }
});

test('district and ward share a single answer across maps while unused shared clues carry over', () => {
  const f = fixture(2);
  f.at(120);
  const district = REGIONAL_QUESTIONS.find(q => q.rule === 'same-region')!;
  const east = REGIONAL_QUESTIONS.find(q => q.rule === 'east')!;
  const g = f.game as any;
  g.pool = g.regionalPool = [district, east];
  f.vote({ kind: 'ask', id: district.id });
  f.game.action('A', 'sendAnswer', { choice: f.hider().answers![0] });
  f.game.devAction('local', null);
  const local = f.game.screenView();
  assert.equal(local.pool.find(q => q.id === district.id)?.text, 'Same ward as us?');
  assert.ok(local.askedHere.includes(district.id));
  assert.ok(local.pool.some(q => q.id === east.id));
  assert.ok(!local.askedHere.includes(east.id));
});

test('river matching checks river frontage and tentacles use the seekers’ radius', () => {
  const atlas = makeAtlas(27, 3);
  const [river, downriver] = atlas.cells.filter(cell => cell.tags.includes('river'));
  const inland = atlas.cells.find(cell => cell.eligible && !cell.tags.includes('river'))!;
  const match = REGIONAL_QUESTIONS.find(q => q.id === 'S-same-river')!;
  assert.equal(answer(match, atlas.cells, river, downriver, hexDistance).text, 'Yes.');
  assert.equal(answer(match, atlas.cells, river, inland, hexDistance).text, 'No.');

  const mine = LOCAL_QUESTIONS.find(q => q.id === 'S-mine-range')!;
  const site = (id: number, x: number, name: string, tags: string[] = []) => ({ id, x, y: 0, name, tags, elevation: 0, region: '' });
  const seeker = site(0, 0, 'Gate');
  const near = site(1, 2, 'East Mine', ['mine']);
  const edge = site(2, 4, 'Hill Mine', ['mine']);
  const outside = site(3, 5, 'Deep Mine', ['mine']);
  assert.deepEqual(answerOptions(mine, [seeker, near, edge, outside], seeker, outside, blockDistance), ['Hill Mine']);
  assert.equal(answer(mine, [seeker, near, outside], seeker, outside, blockDistance).text, 'No comparable feature.');
});

test('a signed valley road is faster on horseback than the shorter foot-only ridge trail', () => {
  const atlas = makeAtlas(27, 3);
  const from = atlas.cells.find(c => c.name === 'Rookton')!;
  const to = atlas.cells.find(c => c.name === 'Pineport')!;
  const walk = routeTable(atlas, from.id, 'walk', 1)(to.id, 0)!;
  const ride = routeTable(atlas, from.id, 'horse', 1)(to.id, 0)!;
  assert.ok(walk.legs.length < ride.legs.length);
  assert.ok(ride.arrive < walk.arrive);
  assert.ok(ride.legs.every(leg => leg.valleyRoad && !leg.footOnlyPass));
  assert.ok(footOnlyPasses(walk).length > 0);
  assert.ok(walk.legs.some(({ from, to, footOnlyPass }) => footOnlyPass && atlas.links.some(link =>
    link.footTrail === 'saddle' && (link.a === from && link.b === to || link.b === from && link.a === to))));
});

test('train schedules recur and only board and disembark at stations', () => {
  const atlas = makeAtlas(27, 5);
  const train = routeTable(atlas, atlas.start, 'train', 1);
  const corridor = atlas.corridors.find(c => c.id === 'valley-rail')!;
  const target = atlas.cells[corridor.stops.at(-1)!];
  const first = train(target.id, 3.25)!;
  // The express and the stopping train alternate: the same service comes round again one interval later.
  let next = train(target.id, first.depart + .01)!;
  while (next.name !== first.name) next = train(target.id, next.depart + .01)!;
  assert.ok(first.depart >= 3.25 && first.arrive > first.depart);
  assert.ok(Math.abs(next.depart - first.depart - MODES.train.interval) < 1e-8);
  assert.ok(Math.abs((next.arrive - next.depart) - (first.arrive - first.depart)) < 1e-8);
  assert.ok([false, true].some(reverse => {
    const service = atlas.corridors.find(c => c.id === first.legs[0].line)!;
    const line = serviceLegs(atlas, service, 1, reverse);
    const start = line.find(l => l.from === atlas.start && l.to === first.legs[0].to);
    const departures = first.depart - (start?.start ?? 0) - servicePhase(service.id, reverse, MODES.train.interval);
    return start && Math.abs(departures / MODES.train.interval - Math.round(departures / MODES.train.interval)) < 1e-8;
  }), 'The train departs when the through service reaches the stop');
  assert.ok(first.legs.every((p, i) => i === 0 || first.legs[i - 1].to === p.from));
  const waypoint = atlas.cells.find(c => isLand(c) && !c.tags.includes('station'))!;
  assert.equal(train(waypoint.id, 10), null);
  assert.equal(routeTable(atlas, waypoint.id, 'train', 1)(target.id, 10), null);
});

test('town street clues compare named frontages, widest roads and block types with the seekers', () => {
  const atlas = makeAtlas(27, 4);
  const town = makeTown(atlas, atlas.cells.find(hex => hex.settlement === 'city')!);
  const wide = town.streets.filter(street => street.kind === 'main');
  assert.ok(wide.length >= 4 && wide.length <= 6);
  assert.ok(town.links.length < 2 * town.blocks.length - town.width - town.height);
  assert.equal(new Set(town.streets.map(street => street.name)).size, town.streets.length);
  for (const street of wide) {
    const [first, last] = [town.blocks[street.blocks[0]], town.blocks[street.blocks.at(-1)!]];
    assert.ok(first.x === last.x && first.y === 0 && last.y === town.height - 1 ||
      first.y === last.y && first.x === 0 && last.x === town.width - 1);
  }
  for (const street of town.streets) for (const [index, block] of street.blocks.entries()) {
    assert.ok(town.blocks[block].streets.some(s => s.name === street.name && s.kind === street.kind));
    if (index) assert.ok(town.links.some(link => link.a === street.blocks[index - 1] && link.b === block && link.street === street.kind));
  }

  const [onStreet, alongStreet] = wide[0].blocks.map(id => town.blocks[id]);
  const offStreet = town.blocks.find(b => b.streets.every(s => !onStreet.streets.some(f => f.name === s.name)))!;
  const narrowBlock = town.blocks.find(b => b.streets.every(s => s.kind === 'lane'))!;
  const differentBlock = town.blocks.find(b => b.kind !== onStreet.kind)!;
  const sameBlock = town.blocks.find(b => b.id !== onStreet.id && b.kind === onStreet.kind) ?? onStreet;
  const ask = (rule: string, other: typeof onStreet) => {
    const question = LOCAL_QUESTIONS.find(q => q.rule === rule)!;
    return answer(question, town.blocks, onStreet, other, blockDistance).text;
  };
  assert.equal(ask('same-street', alongStreet), 'Yes.');
  assert.equal(ask('same-street', offStreet), 'No.');
  assert.equal(ask('same-street-width', alongStreet), 'Yes.');
  assert.equal(ask('same-street-width', narrowBlock), 'No.');
  assert.equal(ask('same-block-type', sameBlock), 'Yes.');
  assert.equal(ask('same-block-type', differentBlock), 'No.');
  const streetQuestion = LOCAL_QUESTIONS.find(q => q.rule === 'same-street')!;
  assert.ok(questionReference(streetQuestion, town.blocks, onStreet, blockDistance)?.includes(wide[0].name));
});

test('railways and canals share bookable interchanges while keeping their own stops', () => {
  const atlas = makeAtlas(91, 3);
  for (const mode of ['train', 'canal'] as const) {
    const [main, branch, extension] = atlas.corridors.filter(c => c.mode === mode && !c.id.endsWith('-stopping'));
    const visited = new Set([main.id]);
    for (const next of [branch, extension].filter(Boolean)) {
      const previous = atlas.corridors.find(c => visited.has(c.id) && c.stops.some(stop => next.stops.includes(stop)))!;
      const interchange = previous.stops.find(stop => next.stops.includes(stop))!;
      assert.ok(atlas.cells[interchange].tags.includes(mode === 'train' ? 'rail-interchange' : 'canal-intersection'));
      const origin = previous.stops.find(stop => !next.stops.includes(stop))!;
      const destination = next.stops.find(stop => !previous.stops.includes(stop))!;
      assert.ok(routeTable(atlas, origin, mode, 1)(interchange, 0));
      const onward = routeTable(atlas, interchange, mode, 1)(destination, 0)!;
      // Either the express or its stopping train may come first.
      assert.equal(onward.name.replace(' Stopping', ' Express'), next.name);
      assert.ok(onward.legs.every(leg => leg.line === next.id || leg.line === next.id + '-stopping'));
      assert.equal(onward.legs.at(-1)!.stop, true);
      visited.add(next.id);
    }
  }
  const hub = atlas.cells.find(c => c.tags.includes('rail-interchange') && c.tags.includes('canal-intersection')) ??
    atlas.cells[atlas.corridors.find(c => c.id === 'upland-rail')!.nodes.at(-1)!];
  const get = (id: string) => REGIONAL_QUESTIONS.find(q => q.id === 'R-' + id)!;
  assert.equal(answer(get('same-interchange'), atlas.cells, hub, hub, hexDistance).text, 'Yes.');
  assert.equal(answer(get('same-canal-intersection'), atlas.cells, hub, hub, hexDistance).text, 'Yes.');
  assert.equal(answer(get('same-size'), atlas.cells, hub, hub, hexDistance).text, 'Yes.');
  assert.equal(answer(get('same-city'), atlas.cells, hub, hub, hexDistance).text, 'Yes.');
  assert.equal(answer(get('count-church'), atlas.cells, hub, hub, hexDistance).text, 'Yes.');
});

test('both parties enter towns at the facility for their regional arrival', () => {
  const travelKinds = { train: 'station', canal: 'dock', row: 'dock', ferry: 'port', coach: 'stable', horse: 'stable', walk: 'gate' } as const;
  for (const [mode, kind] of Object.entries(travelKinds) as [Mode, string][]) {
    const f = fixture();
    const atlas = f.game.screenView().atlas;
    const routeMode = mode === 'horse' ? 'coach' : mode;
    const line = atlas.corridors.find(c => c.mode === routeMode);
    const origin = line?.stops[0] ?? atlas.start;
    const table = routeTable(atlas, origin, mode, 1);
    const target = (line?.stops ?? atlas.cells.map(hex => hex.id)).find(id =>
      atlas.cells[id].eligible && id !== atlas.start && (table(id, 0)?.arrive ?? Infinity) < 100);
    assert.notEqual(target, undefined, mode);
    const g = f.game as any;
    g.hiddenAt = origin;
    f.game.action(f.game.screenView().hider, 'hideTravel', { mode, to: target });
    const hiderRoute = f.hider().secretTravel!;
    const baseline = table(target!, 0)!;
    const boost = mode === 'walk' || mode === 'horse' ? 1.5 : 1;
    const duration = (r: typeof hiderRoute) => r.legs[0].end - r.legs[0].start;
    assert.ok(Math.abs(duration(hiderRoute) * boost - duration(baseline)) < 1e-8, mode + ' uses its intended pace');
    f.at(hiderRoute.arrive);
    f.game.action(f.game.screenView().hider, 'hideLock', undefined);
    const privateView = f.hider();
    assert.equal(privateView.town!.blocks[privateView.exploring].kind, kind, 'Hider arrived by ' + mode);
    // Scout away from the landing, so the party does not find the hider as soon as it enters.
    const spot = privateView.town!.blocks.find(block => block.hiding && block.id !== privateView.exploring)!;
    f.game.action(f.game.screenView().hider, 'explore', { to: spot.id });
    f.at(f.hider().localTravel!.arrive);
    f.game.devAction('regional', null);
    g.position = origin;
    f.vote({ kind: 'travel', mode, to: target! });
    f.at(f.game.screenView().travel!.arrive);
    f.vote({ kind: 'enter' });
    let view = f.game.screenView();
    assert.equal(view.phase, 'local', mode);
    assert.equal(view.town!.blocks[view.position].kind, kind, 'Seekers arrived by ' + mode);
    assert.deepEqual(view.inspected, [view.position]);
    f.vote({ kind: 'leave' });
    f.vote({ kind: 'enter' });
    view = f.game.screenView();
    assert.equal(view.town!.blocks[view.position].kind, kind, 'Re-entry retains the same arrival point');
  }
});

test('the regional speed boost does not shorten seeker or hider walks inside towns', () => {
  const base = .6;
  const f = fixture(3, { travel: base });
  f.game.devAction('regional', null);
  const { atlas, position, speed, townSpeed } = f.game.screenView();
  assert.equal(speed, base * 1.5);
  assert.equal(townSpeed, base);
  const regionalEdge = atlas.links.find(link => link.modes.includes('walk') && [link.a, link.b].includes(position))!;
  const target = regionalEdge.a === position ? regionalEdge.b : regionalEdge.a;
  const unboosted = routeTable(atlas, position, 'walk', base)(target, 0)!;
  f.vote({ kind: 'travel', mode: 'walk', to: target });
  const regional = f.game.screenView().travel!;
  assert.ok(Math.abs((regional.arrive - regional.depart) * 1.5 - (unboosted.arrive - unboosted.depart)) < 1e-8);
  f.at(regional.arrive);

  const neighbor = (town: Town, from: number) => {
    const edge = town.links.find(link => link.a === from || link.b === from)!;
    return edge.a === from ? edge.b : edge.a;
  };
  const hidden = f.hider();
  f.game.action(f.game.screenView().hider, 'explore', { to: neighbor(hidden.town!, hidden.exploring) });
  const scouting = f.hider().localTravel!;
  assert.ok(Math.abs((scouting.arrive - scouting.depart) - 3.5 / (base * 1.8)) < 1e-8);

  f.game.devAction('local', null);
  const visit = f.game.screenView();
  f.vote({ kind: 'travel', mode: 'walk', to: neighbor(visit.town!, visit.position) });
  const local = f.game.screenView().travel!;
  assert.ok(Math.abs((local.arrive - local.depart) - 3.5 / base) < 1e-8);
});

test('clues use distance, tie and absence rules and sketch geometry has no identity metadata', () => {
  const atlas = makeAtlas(185, 2);
  const town = makeTown(atlas, atlas.cells[atlas.start]);
  const west = town.blocks[0], east = town.blocks[2], middle = town.blocks[1];
  const question = { id: 'x', text: 'Survey' };
  assert.equal(answer({ ...question, category: 'Position', rule: 'within', range: 2 }, town.blocks, west, east, blockDistance).text, 'Yes.');
  assert.equal(answer({ ...question, category: 'Position', rule: 'warmer', range: 2 }, town.blocks, west, middle, blockDistance, east).text, 'No.');
  assert.equal(answer({ ...question, category: 'Position', rule: 'closer', feature: 'imaginary' }, town.blocks, west, east, blockDistance).text, 'No comparable feature.');
  const tied = [{ ...west, tags: ['church'] }, { ...east, tags: ['church'] }, { ...middle, tags: ['house'] }];
  assert.equal(answer({ ...question, category: 'Places', rule: 'same-nearest', feature: 'church' }, tied, west, middle, blockDistance).text, 'Yes.');
  const q = { id: 'junction-fixture', text: 'Do three streets meet here?', category: 'Routes', rule: 'junction', sketch: 'junction' } as const;
  const sketch = makeSketch(q, town, middle, 1);
  assert.ok(sketch.streets.length && sketch.marks.every(c => Math.abs(c.x) <= 1 && Math.abs(c.y) <= 1));
  assert.ok(!JSON.stringify(sketch).includes(town.name));
  assert.ok(sketch.marks.every(m => Object.keys(m).sort().join('/') === 'height/kind/x/y'));
});

test('head start, competing proposals, shared clues, cards and curse objective', () => {
  const f = fixture();
  const screen = () => f.game.screenView();
  const start = screen().position;
  const to = f.hider().reachable[1];
  assert.throws(() => f.game.action('B', 'hideTravel', { to, mode: 'walk' }), /belongs to the hider/);
  const route = routeTable(screen().atlas, start, 'walk', 1)(to, 0)!;
  assert.equal(f.game.action('A', 'hideTravel', { to, mode: 'walk' }), 'private');
  f.at(route.arrive + .1);
  assert.equal(screen().position, start);
  assert.equal(f.game.playerView('B').private, undefined);
  f.game.action('A', 'hideLock', {});
  assert.equal(f.hider().settlement, to);
  assert.equal(screen().town, undefined);
  f.at(120);
  assert.equal(screen().phase, 'regional');
  const q = screen().pool.find(q => q.rule === 'within')!;
  const other = screen().pool.find(q => q.category === 'Places')!;
  f.game.action('B', 'vote', { kind: 'ask', id: q.id });
  f.game.action('C', 'vote', { kind: 'ask', id: other.id });
  assert.equal(screen().proposals.question.length, 2);
  assert.equal(screen().pending, null);
  f.game.action('B', 'withdraw', { channel: 'question' });
  assert.equal(screen().proposals.question.length, 1);
  f.game.action('B', 'vote', { kind: 'ask', id: q.id });
  f.game.action('C', 'vote', { kind: 'ask', id: q.id });
  assert.equal(screen().uses[q.id], 1);
  // The card draw waits for the answer and is timed by the number of cards.
  assert.equal(f.hider().draw, null);
  f.at(screen().pending!.until!);
  assert.equal(f.hider().draw!.cards.length, questionDraw(q));
  assert.ok(Math.abs(f.hider().draw!.until - screen().now - (10 + 15 * (questionDraw(q) - 1))) < .0001);
  f.game.action('A', 'keep', { keep: [f.hider().draw!.cards[0].uid], discard: [] });
  const { atlas } = screen();
  assert.equal(screen().clues[0].text, answer(q, atlas.cells, atlas.cells[start], atlas.cells[to], hexDistance).text);
  // A short gap after each answer before the next question.
  assert.equal(screen().lockReason, 'Next question');
  assert.throws(() => f.vote({ kind: 'ask', id: q.id }), /Already answered this round/);
  f.advance(36);
  f.vote({ kind: 'ask', id: other.id });
  assert.equal(screen().uses[other.id], 1);
  f.game.devAction('card', 'veto');
  f.game.action('A', 'play', { uid: f.hider().hand.find(c => c.key === 'veto')!.uid });
  assert.match(screen().clues[0].text, /Vetoed/);
  assert.equal(f.hider().batches, 0);
  assert.equal(f.hider().draw, null);
  f.game.devAction('card', 'limit');
  f.game.action('A', 'play', { uid: f.hider().hand.find(c => c.key === 'limit')!.uid });
  assert.equal(f.hider().handLimit, 7);
  f.game.devAction('card', '45');
  f.game.devAction('card', 'copy');
  const bonus = f.hider().hand.find(c => c.key === '45')!;
  f.game.action('A', 'play', { uid: f.hider().hand.find(c => c.key === 'copy')!.uid, pay: [bonus.uid] });
  assert.equal(f.hider().hand.filter(c => c.key === '45').length, 2);
  (f.game as any).handLimit = 9; // room for the extra test cards
  // Trade: discard two other cards, draw three straight into hand.
  f.game.devAction('card', '15');
  f.game.devAction('card', '15');
  f.game.devAction('card', 'trade2');
  const size = f.hider().hand.length;
  const junk = f.hider().hand.filter(c => c.key === '15').slice(-2).map(c => c.uid);
  const trade = f.hider().hand.find(c => c.key === 'trade2')!.uid;
  f.game.action('A', 'play', { uid: trade, pay: junk });
  assert.equal(f.hider().hand.length, size);
  assert.ok(f.hider().hand.every(c => !junk.includes(c.uid) && c.uid !== trade));
  // Reroll: swaps the incoming question for another of its category and answers that instead.
  f.game.devAction('card', 'reroll');
  f.advance(31);
  const swap = screen().pool.find(q => q.category === 'Places' && !screen().questionsBlocked.includes(q.id) && (screen().uses[q.id] ?? 0) === 0)!;
  f.vote({ kind: 'ask', id: swap.id });
  if (f.hider().draw) f.game.action('A', 'keep', { keep: [f.hider().draw!.cards[0].uid], discard: [f.hider().hand.find(c => c.key !== '45' && c.key !== 'reroll')!.uid] });
  f.game.action('A', 'play', { uid: f.hider().hand.find(c => c.key === 'reroll')!.uid });
  // The hider may only send a true answer to the replacement.
  assert.ok(screen().pending && screen().pending!.question.id !== swap.id);
  const answers = (f.hider() as any).answers as string[];
  assert.ok(answers?.length);
  assert.throws(() => f.game.action('A', 'sendAnswer', { choice: 'not a real answer' }));
  f.game.action('A', 'sendAnswer', { choice: answers[0] });
  assert.ok(screen().clues.some(c => /Randomized/.test(c.text)));
  assert.equal(screen().pending, null);
  f.game.devAction('local', null);
  f.advance(13);
  f.game.devAction('card', 'smith');
  f.game.action('A', 'play', { uid: f.hider().hand.find(c => c.key === 'smith')!.uid }); // free now
  assert.ok(screen().curses[0].targets.length);
  // A smithy a few steps away is preferred over one the party stands on, so the errand costs real time.
  assert.ok(!screen().objectiveHere);
  f.advance(200);
  assert.equal(screen().curses.length, 0);
});

test('"fit the map" head start reaches some hiding towns but not most', () => {
  const f = fixture(3, { hidingTime: 0 });
  const g = f.game as any;
  const seconds = g.hidingSeconds;
  assert.ok(seconds >= 45 && seconds <= 300, String(seconds));
  const total = g.atlas.cells.filter((c: any) => g.canHide(c.id)).length;
  const reach = g.reachFrom(g.start, 0, seconds).length;
  assert.ok(reach > 0 && reach < total * .6, reach + ' of ' + total);
});

test('planning previews the full head start and queues seeker votes without moving anyone', () => {
  const f = fixture(2, {}, true);
  const opening = f.game.screenView();
  assert.equal(opening.phase, 'planning');
  assert.equal(opening.deadline, 30);
  assert.equal(opening.hidingDeadline, 150);
  const firstTown = f.hider().reachable[0];
  const walk = routeTable(opening.atlas, opening.position, 'walk', 1);
  const destination = opening.atlas.cells.find(cell => walk(cell.id, 150) && cell.id !== opening.position)!.id;
  assert.throws(() => f.game.action('A', 'hideTravel', { to: firstTown, mode: 'walk' }), /head start begins/);
  f.vote({ kind: 'travel', to: destination, mode: 'walk' });
  const question = opening.pool.find(q => q.rule === 'east')!;
  f.vote({ kind: 'ask', id: question.id });
  assert.equal(f.game.screenView().proposals.move[0].waiting, true);
  assert.equal(f.game.screenView().proposals.question[0].waiting, true);
  assert.equal(f.game.screenView().travel, null);
  f.at(30);
  assert.equal(f.game.screenView().phase, 'hiding');
  assert.equal(f.game.screenView().deadline, 150);
  f.game.action('A', 'hideTravel', { to: firstTown, mode: 'walk' });
  f.at(150);
  assert.equal(f.game.screenView().phase, 'regional');
  assert.equal(f.game.screenView().travel?.to, destination);
  assert.equal(f.game.screenView().pending?.question.id, question.id);
});

test('each draw tier has its own pick time and queued questions respect cooldowns', () => {
  for (const fast of [false, true]) {
    const f = fixture(2, fast ? applyPace('seektopia', 'fast') : {}, true);
    const opening = f.game.screenView();
    assert.equal(opening.deadline, fast ? 15 : 30);
    f.at(opening.hidingDeadline!);
    const q1 = REGIONAL_QUESTIONS.find(q => q.id === 'S-photo-strip')!;
    const q2 = REGIONAL_QUESTIONS.find(q => q.id === 'R-name-longer')!;
    const q3 = REGIONAL_QUESTIONS.find(q => q.rule === 'east')!;
    assert.deepEqual([q1, q2, q3].map(questionDraw), [1, 2, 3]);
    assert.ok(REGIONAL_QUESTIONS.concat(LOCAL_QUESTIONS).filter(q => q.category === 'Photos').every(q => questionDraw(q) === 1));
    (f.game as any).pool = [q1, q2, q3];
    f.vote({ kind: 'ask', id: q2.id });
    const asking = f.game.screenView();
    assert.equal(Math.round(asking.pending!.until! - asking.now), fast ? 7 : 10);
    f.vote({ kind: 'ask', id: q3.id });
    assert.equal(f.game.screenView().proposals.question[0].waiting, true);
    f.at(asking.pending!.until!);
    const answered = f.game.screenView();
    assert.equal(Math.round(answered.questionLock - answered.now), 20);
    assert.equal(f.hider().draw!.cards.length, 2);
    assert.equal(Math.round(f.hider().draw!.until - answered.now), fast ? 17 : 25);
    const baseUntil = f.hider().draw!.until;
    f.at(answered.questionLock);
    const second = f.game.screenView();
    assert.equal(second.pending?.question.id, q3.id);
    f.vote({ kind: 'ask', id: q1.id });
    f.at(second.pending!.until!);
    assert.equal(Math.round(f.game.screenView().questionLock - f.game.screenView().now), 35);
    if (!fast) {
      assert.equal(f.hider().draw!.cards.length, 2);
      assert.equal(Math.round(f.hider().draw!.until - baseUntil), 10);
      f.at(f.hider().draw!.until);
    }
    assert.equal(f.hider().draw!.cards.length, 3);
    assert.equal(Math.round(f.hider().draw!.until - f.game.screenView().now), fast ? 27 : 40);
    f.game.action('A', 'keep', { keep: [f.hider().draw!.cards[0].uid], discard: [] });
    f.at(f.game.screenView().questionLock);
    assert.equal(f.game.screenView().pending?.question.id, q1.id);
    f.at(f.game.screenView().pending!.until!);
    assert.equal(f.hider().draw!.cards.length, 1);
    assert.equal(Math.round(f.hider().draw!.until - f.game.screenView().now), fast ? 7 : 10);
  }
});

test('a follow-up trip can pass while the party is on a train and leaves from its arrival stop', () => {
  const f = fixture(2);
  f.game.devAction('regional', null);
  const { atlas, now } = f.game.screenView();
  const [at, stop] = atlas.corridors.find(line => line.mode === 'train')!.stops;
  (f.game as any).position = at;
  const walk = routeTable(atlas, stop, 'walk', 1);
  const next = atlas.cells.find(cell => cell.id !== at && cell.id !== stop && walk(cell.id, now)?.legs.length === 1)!.id;
  f.vote({ kind: 'travel', mode: 'train', to: stop });
  const train = f.game.screenView().travel!;
  f.vote({ kind: 'travel', mode: 'walk', to: next });
  assert.equal(f.game.screenView().travel, train);
  assert.equal(f.game.screenView().proposals.move[0].waiting, true);
  f.at(train.arrive);
  assert.equal(f.game.screenView().travel?.mode, 'walk');
  assert.equal(f.game.screenView().travel?.legs[0].from, stop);
  assert.equal(f.game.screenView().travel?.to, next);
});

test('a category curse blocks that entire category and leaves other categories open', () => {
  const f = fixture(3);
  f.game.devAction('regional', null);
  const start = f.game.screenView();
  const orientation = REGIONAL_QUESTIONS.find(q => q.rule === 'east')!;
  const distance = start.pool.find(q => q.rule === 'within')!;
  const game = f.game as any;
  const terrain = REGIONAL_QUESTIONS.find(q => q.rule === 'higher')!;
  game.pool = [orientation, distance, terrain];
  f.game.devAction('card', 'radar');
  f.game.action(start.hider, 'play', { uid: f.hider().hand.find(c => c.key === 'radar')!.uid });
  const cursed = f.game.screenView();
  assert.equal(cursed.questionLock, 0);
  assert.match(cursed.blockReasons[orientation.id], /Compass on the Fritz/);
  assert.match(cursed.blockReasons[distance.id], /Compass on the Fritz/);
  assert.ok(!cursed.questionsBlocked.includes(terrain.id));
  f.vote({ kind: 'ask', id: terrain.id });
  f.at(f.game.screenView().pending!.until!);
  assert.ok(f.game.screenView().questionLock > 0);
  f.advance(36);
  assert.equal(f.game.screenView().questionLock, 0);
  assert.match(f.game.screenView().blockReasons[orientation.id], /Compass on the Fritz/);
});

test('the hider can reopen regional travel before time runs out, without exposing their town', () => {
  const f = fixture(3);
  const opening = f.game.screenView();
  const route = routeTable(opening.atlas, opening.position, 'walk', opening.speed);
  const to = f.hider().reachable.find(id => (route(id, 0)?.arrive ?? Infinity) < 40)!;
  f.game.action(opening.hider, 'hideTravel', { to, mode: 'walk' });
  f.at(route(to, 0)!.arrive + 1);
  f.game.action(opening.hider, 'hideLock', {});
  assert.equal(f.hider().settlement, to);
  assert.equal(f.game.action(opening.hider, 'hideLeave', {}), 'private');
  assert.equal(f.hider().town, null);
  assert.equal(f.hider().hiddenAt, to);
  assert.equal(f.game.screenView().position, opening.position);
  assert.ok(f.hider().reachable.some(id => id !== to));
  f.game.extendTime(10);
  assert.equal(f.game.screenView().deadline, opening.deadline! + 10);
  f.at(opening.deadline! + 1);
  assert.equal(f.game.screenView().phase, 'hiding');
  f.at(opening.deadline! + 11);
  assert.throws(() => f.game.action(opening.hider, 'hideLeave', {}), /head start is over/);
});

test('Easy leaves photo towns to the players and preserves local deductions and checked blocks on re-entry', () => {
  const f = fixture(3, { easy: 1 });
  const g = f.game as any;
  f.game.devAction('regional', null);
  const atlas = f.game.screenView().atlas;
  const hiddenTown = f.hider().town!;
  const regionalQuestion = REGIONAL_QUESTIONS.find(q => q.feature === 'rectangle' && q.rule === 'photo')!;
  g.regionalPool = [regionalQuestion];
  const photo = makePhoto(hiddenTown, 'rectangle', photoCrops(hiddenTown, 'rectangle')[0]);
  const before = f.game.screenView().ruledOut;
  g.addClue(regionalQuestion, atlas.start, { text: 'Photo sent.', photo });
  // Photos are for the players to judge, so easy mode crosses out nothing more from one.
  assert.deepEqual(f.game.screenView().ruledOut, before);
  f.game.devAction('local', null);
  const local = f.game.screenView(), town = local.town!;
  const hiding = town.blocks[f.hider().chosen!];
  const question = LOCAL_QUESTIONS.find(q => q.rule === 'same-block-type')!;
  g.pool = [question];
  const origin = town.blocks.find(b => b.hiding && b.kind === hiding.kind)!;
  g.addClue(question, origin.id, { text: 'Yes.' });
  const next = town.links.find(l => l.a === local.position || l.b === local.position)!;
  const walked = next.a === local.position ? next.b : next.a;
  g.inspected.add(walked); // the destination was checked before the party left
  const ruled = f.game.screenView().ruledOut!;
  // Only hiding blocks are ever crossed out; non-hiding blocks (fields, the entrance) are never spots to rule out.
  assert.ok(town.blocks.filter(b => b.hiding && b.kind !== hiding.kind).every(b => ruled.includes(b.id)));
  assert.ok(town.blocks.filter(b => !b.hiding).every(b => !ruled.includes(b.id)));
  f.vote({ kind: 'leave' });
  f.vote({ kind: 'enter' });
  assert.deepEqual(f.game.screenView().ruledOut, ruled);
  assert.ok(f.game.screenView().inspected.includes(walked));
});

test('hard-mode seekers can change an exclusion from suspected to confirmed and erase either', () => {
  const f = fixture(3, { easy: 0 });
  f.game.devAction('regional', null);
  const at = f.game.screenView().position;
  f.game.action('B', 'annotate', { kind: 'exclude', at, set: true });
  assert.equal(f.game.screenView().annotations[0].exclusion, 'suspected');
  f.game.action('B', 'annotate', { kind: 'exclude', at, exclusion: 'confirmed', set: true });
  assert.equal(f.game.screenView().annotations.length, 1);
  assert.equal(f.game.screenView().annotations[0].exclusion, 'confirmed');
  f.game.action('B', 'annotate', { kind: 'exclude', at, set: false });
  assert.deepEqual(f.game.screenView().annotations, []);
});

test('an entire game rotates hiders, reveals exact spots, and scores retained bonuses', () => {
  const f = fixture(2);
  for (let turn = 0; turn < 2; turn++) {
    const initial = f.game.screenView();
    assert.equal(initial.phase, 'hiding');
    assert.equal(initial.hider, turn ? 'B' : 'A');
    f.at(initial.deadline!);
    const target = f.hider().settlement!;
    assert.ok(initial.atlas.cells[target].eligible);
    assert.notEqual(initial.position, target);
    const town = f.hider().town!;
    const spot = town.blocks.find(b => b.hiding && blockDistance(b, town.blocks[town.entrance]) === 1 &&
      townRoute(town, town.entrance, b.id, 0, 1)?.legs.length === 1)!;
    f.game.action(initial.hider, 'explore', { to: spot.id });
    f.advance(3);
    f.game.action(initial.hider, 'spot', {});
    f.game.devAction('card', '60');
    f.vote({ kind: 'travel', mode: 'walk', to: target });
    f.at(f.game.screenView().travel!.arrive);
    assert.equal(f.game.screenView().phase, 'regional'); // arriving alone does not start the town search
    f.vote({ kind: 'enter' });
    const local = f.game.screenView();
    assert.equal(local.phase, 'local');
    assert.equal(local.town!.name, initial.atlas.cells[target].name);
    assert.equal(local.result, null);
    assert.equal(f.game.playerView(local.seekers[0]).private, undefined);
    assert.throws(() => f.game.action(initial.hider, 'explore', { to: spot.id }), /Choose a town block/);
    assert.equal(local.clues.length, 0); // entering says nothing about whether this is the right town
    f.vote({ kind: 'travel', mode: 'walk', to: spot.id });
    f.at(f.game.screenView().travel!.arrive);
    const end = f.game.screenView();
    assert.equal(end.phase, 'reveal');
    assert.equal(end.result!.spotId, spot.id);
    assert.equal(end.result!.score, end.result!.hiding + end.result!.total + 60); // head start counts
    f.game.advance();
    if (!turn) {
      const planning = f.game.screenView();
      assert.equal(planning.phase, 'planning');
      assert.equal(planning.position, target);
      f.at(planning.deadline!);
    }
  }
  assert.ok(f.finish?.headline.includes('wins') || f.finish?.headline.includes('share the win'));
});

test('a thermometer needs displacement and a regional time cap reveals a valid town', () => {
  const f = fixture(2, { searchCap: 5 });
  f.at(120);
  const initial = f.game.screenView();
  const at = initial.position;
  const hidden = f.hider().settlement!;
  const q = initial.pool.find(q => q.rule === 'warmer')!;
  const route = routeTable(initial.atlas, at, 'walk', 1);
  const neighbor = initial.atlas.cells.find(c => isLand(c) && c.id !== hidden && hexDistance(c, initial.atlas.cells[at]) === 1 && route(c.id, 120)?.legs.length === 1)!;
  f.vote({ kind: 'ask', id: q.id });
  f.vote({ kind: 'travel', to: neighbor.id, mode: 'walk' });
  f.at(f.game.screenView().travel!.arrive);
  assert.equal(f.game.screenView().pending?.walking, true);
  assert.equal(f.game.screenView().pending?.until, null); // no time limit while walking
  f.vote({ kind: 'travel', to: at, mode: 'walk' });
  f.at(f.game.screenView().travel!.arrive);
  f.advance(150); // well past the old 120 s cap
  assert.equal(f.game.screenView().pending?.walking, true);
  const far = initial.atlas.cells.find(c => isLand(c) && hexDistance(c, initial.atlas.cells[at]) === q.range &&
    route(c.id, 120)?.legs.every(l => l.to !== hidden))!;
  f.vote({ kind: 'travel', to: far.id, mode: 'walk' });
  f.at(f.game.screenView().travel!.arrive);
  assert.equal(f.game.screenView().pending?.walking, false);
  f.at(f.game.screenView().pending!.until!);
  assert.match(f.game.screenView().clues[0].text, /^(Yes|No)\.$/);
  f.game.action('B', 'annotate', { kind: 'pin', at });
  f.at(initial.cap!);
  const reveal = f.game.screenView();
  assert.equal(reveal.phase, 'reveal');
  assert.equal(reveal.result!.found, false);
  assert.equal(reveal.town!.entrance, reveal.position);
  assert.deepEqual(reveal.annotations, []);
  assert.equal(reveal.result!.total, 300);
});

test('passing through the hidden hex without a stop leaves the game regional', () => {
  const f = fixture(2);
  const start = f.game.screenView();
  const rail = routeTable(start.atlas, start.position, 'train', 1);
  const walk = routeTable(start.atlas, start.position, 'walk', 1);
  const canHide = (id: number) => id !== start.position && start.atlas.cells[id].eligible && (walk(id, 0)?.arrive ?? Infinity) < 119;
  const trip = start.atlas.cells.map(c => rail(c.id, 120)).find(route => route?.legs.some(leg => !leg.stop && canHide(leg.to)))!;
  const hidden = trip.legs.find(leg => !leg.stop && canHide(leg.to))!.to;
  f.game.action(start.hider, 'hideTravel', { to: hidden, mode: 'walk' });
  f.at(walk(hidden, 0)!.arrive);
  f.game.action(start.hider, 'hideLock', {});
  f.at(120);
  f.vote({ kind: 'travel', to: trip.to, mode: 'train' });
  const active = f.game.screenView().travel!;
  f.at(active.legs.find(leg => leg.to === hidden)!.end);
  assert.equal(f.game.screenView().position, hidden);
  assert.equal(f.game.screenView().phase, 'regional');
  f.at(active.arrive);
  f.vote({ kind: 'travel', to: hidden, mode: 'walk' });
  f.at(f.game.screenView().travel!.arrive);
  assert.equal(f.game.screenView().phase, 'regional');
  f.vote({ kind: 'enter' });
  assert.equal(f.game.screenView().phase, 'local');
  assert.equal(f.game.screenView().town!.hexId, hidden);
  const q = f.game.screenView().pool.find(q => q.rule !== 'warmer' && !f.game.screenView().questionsBlocked.includes(q.id))!;
  f.vote({ kind: 'ask', id: q.id });
  f.at(f.game.screenView().pending!.until!);
  assert.doesNotMatch(f.game.screenView().clues[0].text, /isn’t in/); // the right town answers normally
});

test('entering the wrong town is silent; a local question there is rejected and pauses questions, but the hider still draws', () => {
  const f = fixture(2);
  f.at(120);
  const start = f.game.screenView();
  const hidden = f.hider().settlement!;
  const walk = routeTable(start.atlas, start.position, 'walk', 1);
  const wrong = start.atlas.cells.filter(c => c.eligible && c.id !== hidden && c.id !== start.position)
    .map(c => ({ c, r: walk(c.id, 120) })).filter(x => x.r && x.r.legs.every(l => l.to !== hidden))
    .sort((a, b) => a.r!.arrive - b.r!.arrive)[0].c;
  f.vote({ kind: 'travel', to: wrong.id, mode: 'walk' });
  f.at(f.game.screenView().travel!.arrive);
  assert.equal(f.game.screenView().townCheck, null);
  f.vote({ kind: 'enter' });
  const inside = f.game.screenView();
  assert.equal(inside.phase, 'local');
  assert.equal(inside.town!.hexId, wrong.id);
  assert.equal(f.hider().spotFixed, false);
  assert.equal(inside.clues.length, 0);
  const q = inside.pool.find(q => q.rule !== 'warmer' && !inside.questionsBlocked.includes(q.id))!;
  f.vote({ kind: 'ask', id: q.id });
  const after = f.game.screenView();
  assert.equal(after.phase, 'local');
  assert.match(after.clues[0].text, /isn’t in/);
  assert.equal(after.clues[0].rejected, true);
  const deduction = (f.game as any).seekerBrain;
  deduction.sync();
  assert.ok(deduction.towns.includes(hidden));
  assert.ok(!deduction.towns.includes(wrong.id));
  assert.equal(Math.round(after.questionLock - after.now), questionDraw(q) === 3 ? 35 : 20);
  assert.equal(after.uses[q.id], 1); // a rejected question still earns the hider a draw
  assert.ok(f.hider().draw);
  assert.throws(() => f.vote({ kind: 'ask', id: q.id }));
  f.advance(31);
  assert.ok(f.game.screenView().questionsBlocked.includes(q.id)); // still refused: this town was rejected
  f.vote({ kind: 'leave' });
  assert.equal(f.game.screenView().phase, 'regional');
  assert.equal(f.game.screenView().position, wrong.id);
});

test('shared rail and water corridors use distinct curves and snapshot geometry is rebuilt once', () => {
  const f = fixture(2);
  const screen = f.game.screenView();
  const atlas = screen.atlas;
  const chart = makeCartography(atlas);
  const [mirror, cross] = atlas.corridors.filter(c => c.mode === 'canal');
  const spur = mirror.nodes.findIndex((id, i) => i > 0 && cross.nodes.some((other, j) =>
    other === id && (cross.nodes[j - 1] === mirror.nodes[i - 1] || cross.nodes[j + 1] === mirror.nodes[i - 1])));
  assert.ok(spur > 0);
  const reach = '/' + mirror.nodes[spur - 1] + '/' + mirror.nodes[spur];
  assert.deepEqual(chart.segments.get(mirror.id + reach), chart.segments.get(cross.id + reach), 'Both canal services sail through the same physical channel');
  let shared = 0;
  for (const canal of atlas.corridors.filter(c => c.mode === 'canal' || c.mode === 'row')) for (let i = 1; i < canal.nodes.length; i++) {
    const a = canal.nodes[i - 1], b = canal.nodes[i];
    const river = chart.segments.get(canal.id + '/' + a + '/' + b)!;
    for (const rail of atlas.corridors.filter(c => c.mode === 'train')) {
      const track = chart.segments.get(rail.id + '/' + a + '/' + b);
      if (!track) continue;
      const p = curvePosition(river, .5), q = curvePosition(track, .5);
      assert.ok(Math.hypot(p.x - q.x, p.y - q.y) >= 8);
      shared++;
    }
  }
  assert.ok(shared > 0, 'Fixture demonstrates parallel routes');
  const wrap = (view: Snapshot['view']) => ({ gameId: 'seektopia', view }) as Snapshot;
  const wire = packSeektopiaSnapshot(wrap(screen));
  const decode = createSeektopiaDecoder();
  const rebuilt = decode(wire).view;
  assert.deepEqual(rebuilt, screen);
  assert.equal(decode(wire).view.atlas, rebuilt.atlas);
  assert.equal(wire.view.private, undefined);
  assert.equal(wire.view.atlas.cells, undefined);
  assert.ok(JSON.stringify(wire).length < JSON.stringify(wrap(screen)).length / 10);
  f.at(120);
  const personal = f.game.playerView(f.game.screenView().hider);
  const packed = packSeektopiaSnapshot(wrap(personal));
  assert.deepEqual(decode(packed).view, personal);
  assert.equal(packed.view.town, undefined);
  assert.equal(packed.view.private.town.blocks, undefined);
});

test('seekers can vote to abandon a distance survey', () => {
  const f = fixture(2);
  f.at(120);
  const q = f.game.screenView().pool.find(q => q.rule === 'warmer')!;
  f.vote({ kind: 'ask', id: q.id });
  assert.equal(f.game.screenView().pending?.walking, true);
  f.vote({ kind: 'cancel' });
  assert.equal(f.game.screenView().pending, null);
  assert.match(f.game.screenView().clues[0].text, /abandoned/);
  assert.throws(() => f.vote({ kind: 'cancel' }));
});

test('photo crops include the building and match only towns with the same scene', () => {
  const atlas = makeAtlas(27, 5);
  const towns = atlas.cells.filter(c => c.settlement).slice(0, 12).map(c => makeTown(atlas, c));
  let checked = 0;
  for (const town of towns) for (const kind of PHOTO_KINDS) {
    const crops = photoCrops(town, kind);
    if (!town.blocks.some(b => b.kind === kind)) { assert.equal(crops.length, 0); continue; }
    assert.ok(crops.length > 0 && crops.every(c => validCrop(town, kind, c) && c.width * c.height >= 3 && c.width * c.height <= 4));
    assert.ok(!validCrop(town, kind, { x: 0, y: 0, width: 3, height: 3 }));
    const photo = makePhoto(town, kind, quietCrop(town, kind, new Rng(1))!);
    assert.ok(photoMatches(town, photo));
    assert.ok(photo.cells.some(c => c.kind === kind));
    checked++;
  }
  assert.ok(checked > 10);
});

test('the 8 wards and photo formats use public town geometry', () => {
  const atlas = makeAtlas(27, 4);
  const town = makeTown(atlas, atlas.cells[atlas.start]);
  assert.equal(new Set(town.blocks.map(block => block.region)).size, 8);
  const tallest = photoCrops(town, 'tallest')[0];
  assert.ok(tallest && photoMatches(town, makePhoto(town, 'tallest', tallest)));
  assert.ok(town.blocks.some(b => b.height === Math.max(...town.blocks.map(block => block.height)) &&
    b.x >= tallest.x && b.x < tallest.x + tallest.width && b.y >= tallest.y && b.y < tallest.y + tallest.height));
  const trace = makePhoto(town, 'trace', photoCrops(town, 'trace')[0]);
  assert.equal(trace.streets.length, 3);
  assert.ok(trace.cells.every(cell => cell.kind === 'field' && !cell.water));
  assert.ok(photoMatches(town, trace));
  assert.deepEqual(REGIONAL_QUESTIONS.filter(q => q.rule === 'within').map(q => q.range), [3, 6, 9, 12]);
  assert.deepEqual(LOCAL_QUESTIONS.filter(q => q.rule === 'within').map(q => q.range), [2, 3, 4, 5]);
  assert.ok(['L-home', 'L-same-block-type'].every(id => LOCAL_QUESTIONS.some(q => q.category === 'Places' && q.id === id)));
  for (const [kind, area] of [['strip', 5], ['rectangle', 6], ['neighbor', 1], ['street', 2]] as const) {
    const local = kind === 'neighbor' || kind === 'street';
    const anchor = local ? town.blocks.find(block => block.hiding && photoCrops(town, kind, block.id).length)!.id : undefined;
    const crop = photoCrops(town, kind, anchor)[0];
    assert.equal(crop.width * crop.height, area);
    const photo = makePhoto(town, kind, crop);
    assert.ok(photoMatches(town, photo, anchor));
    if (anchor !== undefined) {
      const block = town.blocks[anchor];
      assert.ok(!validCrop(town, kind, { ...crop, x: block.x, y: block.y }, anchor));
    }
  }
});

test('name clues compare letters and give seekers one true rhyme in five shuffled words', () => {
  const f = fixture(2);
  f.at(120);
  const g = f.game as any;
  const longer = REGIONAL_QUESTIONS.find(q => q.rule === 'name-longer')!;
  const rhyme = REGIONAL_QUESTIONS.find(q => q.rule === 'name-rhyme')!;
  g.pool = g.regionalPool = [longer, rhyme];
  const { atlas, position } = f.game.screenView();
  const seekers = { ...atlas.cells[position], name: 'High Dale' };
  assert.equal(answer(longer, atlas.cells, seekers, { ...seekers, name: 'North-Den' }, hexDistance).text, 'No.');
  assert.equal(answer(longer, atlas.cells, seekers, { ...seekers, name: 'Alderbrook' }, hexDistance).text, 'Yes.');
  const outsideTown = atlas.cells.find(cell => isLand(cell) && !cell.settlement)!;
  assert.equal(answer(longer, atlas.cells, outsideTown, seekers, hexDistance).text, 'No comparable feature.');

  f.vote({ kind: 'ask', id: longer.id });
  f.game.action('A', 'sendAnswer', { choice: f.hider().answers![0] });
  assert.equal(f.game.screenView().clues[0].reference, atlas.cells[position].name.length + ' letters in our settlement’s name');
  f.advance(21);
  f.vote({ kind: 'ask', id: rhyme.id });
  const offer = f.hider().rhyme!;
  assert.equal(new Set(offer.decoys).size, 8);
  assert.ok(!offer.decoys.includes(offer.word));
  const hiddenId = f.hider().settlement!;
  for (const word of offer.decoys) {
    assert.ok(atlas.cells.some(cell => cell.eligible && cell.id !== position && cell.id !== hiddenId && settlementRhyme(cell.name) === word));
  }
  assert.ok(!JSON.stringify(f.game.screenView()).includes('decoys'));
  const choice = f.hider().answers![0];
  assert.throws(() => f.game.action('A', 'sendAnswer', { choice, rhyme: [offer.word, ...offer.decoys.slice(0, 3)] }), /different decoys/);
  const picked = offer.decoys.slice(-4);
  f.game.action('A', 'sendAnswer', { choice, rhyme: picked });
  const words = f.game.screenView().clues[0].rhymeWords!;
  const trueRhyme = settlementRhyme(atlas.cells[hiddenId].name);
  assert.equal(new Set(words).size, 5);
  assert.equal(words.filter(word => word === trueRhyme).length, 1);
  assert.ok(picked.every(word => words.includes(word)));
  for (const word of words) assert.ok(atlas.cells.some(cell => cell.eligible && cell.id !== position && settlementRhyme(cell.name) === word));
  g.seekerBrain.sync();
  assert.ok(g.seekerBrain.towns.includes(hiddenId));
  assert.ok(g.seekerBrain.towns.every((id: number) => words.includes(settlementRhyme(atlas.cells[id].name)!)));
  f.advance(21);
  g.position = atlas.cells.find(cell => cell.eligible && cell.id !== position)!.id;
  assert.throws(() => f.vote({ kind: 'ask', id: rhyme.id }), /Already asked this round/);
});

test('rhyme timeout keeps selected decoys and fills the unselected slots', () => {
  const f = fixture(2);
  f.at(120);
  const q = REGIONAL_QUESTIONS.find(entry => entry.rule === 'name-rhyme')!;
  (f.game as any).pool = [q];
  f.vote({ kind: 'ask', id: q.id });
  const offer = f.hider().rhyme!;
  const picked = offer.decoys.slice(-2);
  f.game.action('A', 'answerPick', { rhyme: picked });
  f.advance(21);
  const words = f.game.screenView().clues[0].rhymeWords!;
  assert.equal(new Set(words).size, 5);
  assert.ok([offer.word, ...picked].every(word => words.includes(word)));
  assert.ok(words.every(word => word === offer.word || offer.decoys.includes(word)));
});

test('closest-landmark clues use the whole town and answer with zero, one, or several mines', () => {
  const q = LOCAL_QUESTIONS.find(entry => entry.id === 'L-tentacle-mine')!;
  for (const count of [0, 1, 2]) {
    const f = fixture(2);
    const g = f.game as any;
    const { atlas, position } = f.game.screenView();
    const cell = atlas.cells.find(site => site.eligible && site.id !== position && (site.counts?.mine ?? 0) === count)!;
    g.lock(cell.id);
    f.game.devAction('local', null);
    const { town } = f.game.screenView();
    const sites = town!.blocks;
    const origin = sites[town!.entrance];
    const hidingSpots = sites.filter(spot => spot.hiding);
    const mines = sites.filter(site => site.tags.includes('mine'));
    const hidden = mines.at(-1) ?? hidingSpots[0];
    const expected = mines.length ? mines.at(-1)!.name : 'None in this town.';
    assert.equal(mines.length, count);
    assert.deepEqual(answerOptions(q, sites, origin, hidden, blockDistance), [expected]);
    assert.deepEqual(answerOptions(q, sites, sites.at(-1)!, hidden, blockDistance), [expected]);
    g.chosen = hidden.id;
    g.pool = makePool([q], sites, hidingSpots, origin, blockDistance, 18, new Rng(27), atlas.cells);
    f.vote({ kind: 'ask', id: q.id });
    assert.deepEqual(f.hider().answers, [expected]);
    assert.throws(() => f.game.action('A', 'sendAnswer', { choice: 'Imaginary building' }), /not true/);
    f.game.action('A', 'sendAnswer', { choice: expected });
    assert.equal(f.game.screenView().clues[0].text, expected);
  }
  const origin = { id: 0, x: 0, y: 0, name: 'Gate', tags: [], elevation: 0, region: 'Ward' };
  const hidden = { ...origin, id: 1, x: 10, name: 'Hide' };
  const east = { ...hidden, id: 2, x: 11, name: 'East Mine', tags: ['mine'] };
  const west = { ...hidden, id: 3, x: 9, name: 'West Mine', tags: ['mine'] };
  assert.deepEqual(answerOptions(q, [origin, hidden, east, west], origin, hidden, blockDistance), ['East Mine', 'West Mine']);
});
test('service closure can be voted away at a repair stop and bridge closure keeps a slower detour', () => {
  const f = fixture(2);
  f.at(120);
  const g = f.game as any;
  const play = (key: string) => {
    f.game.devAction('card', key);
    f.game.action('A', 'play', { uid: f.hider().hand.find(card => card.key === key)!.uid });
  };
  play('signal');
  const closure = f.game.screenView().curses[0];
  assert.equal(closure.repairMode, 'train');
  assert.ok(!f.game.screenView().availableModes.includes('train'));
  g.position = closure.targets[0];
  assert.ok(f.game.screenView().curses[0].canRepair);
  f.vote({ kind: 'repair', mode: 'train' });
  assert.ok(f.game.screenView().availableModes.includes('train'));
  const atlas = f.game.screenView().atlas;
  const crossing = atlas.links.find(l => l.bridge && routeTable(atlas, l.a, 'walk', 1, l)(l.b, 0))!;
  g.position = crossing.a;
  play('bridge');
  const closed = f.game.screenView().curses[0].bridge!;
  g.position = closed.a;
  const open = routeTable(atlas, closed.a, 'walk', g.speed)(closed.b, g.time())!;
  const detour = g.seekRoute(closed.b, 'walk', g.time())!;
  assert.ok(detour.arrive > open.arrive);
});

test('walking dice curse waits for the private casting walk and rolls only on the committed steps', () => {
  const f = fixture(2);
  f.at(120);
  const g = f.game as any;
  const roll = g.ctx.rng.int;
  try {
    g.ctx.rng.int = () => 5;
    f.game.devAction('card', 'boots');
    f.game.action('A', 'play', { uid: f.hider().hand.find(card => card.key === 'boots')!.uid });
    assert.equal(f.hider().curseWalk?.steps, 6);
    assert.equal(f.hider().localTravel?.legs.length, 6);
    assert.equal(f.game.screenView().curses.length, 0);
    f.at(f.hider().curseWalk!.done);
    assert.equal(f.game.screenView().curses[0]?.name, 'Muddy Bootlaces');
    const at = g.time();
    const route = g.sites.map((site: { id: number }) => g.seekRoute(site.id, 'walk', at)).find((r: any) => r?.legs.length >= 2);
    let rolls = 0;
    g.ctx.rng.int = () => rolls++ === 0 ? 0 : 5;
    g.seekRoute(route.to, 'walk', at);
    assert.equal(rolls, 0);
    f.vote({ kind: 'travel', to: route.to, mode: 'walk' });
    const first = f.game.screenView().travel!.legs[0];
    assert.equal(rolls, 1);
    assert.ok(Math.abs((first.end - first.start) * .6 - (route.legs[0].end - route.legs[0].start)) < .01);
    f.at(first.end);
    assert.equal(rolls, 2);
  } finally { g.ctx.rng.int = roll; }
});
