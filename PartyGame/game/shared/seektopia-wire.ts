import { makeAtlas, makeTown, type Atlas, type AtlasSpec, type Town } from './seektopia-atlas';
import type { HiderView, SeektopiaView } from './seektopia-view';
import type { Snapshot } from './types';

interface AtlasReference { spec: AtlasSpec }
interface TownReference { hexId: number }
type WireView = Omit<SeektopiaView, 'atlas' | 'town' | 'private'> & {
  atlas: AtlasReference;
  town?: TownReference;
  private?: Omit<HiderView, 'town'> & { town: TownReference | null };
};
const reference = (town: Town) => ({ hexId: town.hexId });

/** Geometry is deterministic. Send its inputs and keep each role's map references separate. */
export function packSeektopiaSnapshot(snapshot: Snapshot): Snapshot {
  if (snapshot.gameId !== 'seektopia' || !snapshot.view?.atlas?.spec) return snapshot;
  const view = snapshot.view as SeektopiaView;
  const { atlas, town, private: personal, ...dynamic } = view;
  const packed: WireView = {
    ...dynamic, atlas: { spec: atlas.spec },
    ...(town ? { town: reference(town) } : {}),
    ...(personal ? { private: { ...personal, town: personal.town ? reference(personal.town) : null } } : {}),
  };
  return { ...snapshot, view: packed };
}

export function createSeektopiaDecoder() {
  let cachedAtlas: Atlas | undefined;
  let key = '';
  const towns = new Map<number, Town>();
  return (snapshot: Snapshot): Snapshot => {
    if (snapshot.gameId !== 'seektopia' || !snapshot.view?.atlas?.spec || snapshot.view.atlas.cells) return snapshot;
    const view = snapshot.view as WireView;
    const { seed, players, size, density } = view.atlas.spec;
    const next = [seed, players, size, density].join('/');
    if (!cachedAtlas || key !== next) {
      cachedAtlas = makeAtlas(seed, players, size, density);
      key = next;
      towns.clear();
    }
    const atlas = cachedAtlas;
    const townFor = ({ hexId }: TownReference) => {
      let town = towns.get(hexId);
      if (!town) {
        town = makeTown(atlas, atlas.cells[hexId]);
        if (towns.size >= 8) towns.clear();
        towns.set(hexId, town);
      }
      return town;
    };
    const { town, private: personal, ...dynamic } = view;
    const decoded: SeektopiaView = {
      ...dynamic, atlas,
      ...(town ? { town: townFor(town) } : {}),
      ...(personal ? { private: { ...personal, town: personal.town ? townFor(personal.town) : null } } : {}),
    };
    return { ...snapshot, view: decoded };
  };
}
