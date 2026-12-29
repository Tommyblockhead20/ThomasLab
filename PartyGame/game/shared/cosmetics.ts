// Things a player's 3D character can wear. A few are free; every other one is the prize for one achievement, and the
// harder the achievement (its `tier`), the fancier the prize: tier 3 pieces move or glow. Match the prize to the
// achievement's name, what you do for it, or its game.
// The shapes themselves are built in src/ui/character.ts, keyed by `id`.
import { ACHIEVEMENTS, ACHIEVEMENT_BY_ID } from './achievements';

export type CosmeticSlot = 'hat' | 'face' | 'neck' | 'back' | 'aura';
export const COSMETIC_SLOTS: { id: CosmeticSlot; name: string }[] = [
  { id: 'hat', name: 'Head' },
  { id: 'face', name: 'Face' },
  { id: 'neck', name: 'Neck' },
  { id: 'back', name: 'Back' },
  { id: 'aura', name: 'Effect' },
];
export interface CosmeticDef {
  id: string;
  slot: CosmeticSlot;
  name: string;
  /** The achievement that unlocks it. None: everyone has it. */
  need?: string;
}

export const COSMETICS: CosmeticDef[] = [
  { id: 'beanie', slot: 'hat', name: 'Beanie' },
  { id: 'glasses', slot: 'face', name: 'Round Glasses' },
  { id: 'scarf', slot: 'neck', name: 'Striped Scarf' },
  { id: 'balloon', slot: 'back', name: 'Balloon' },
  { id: 'starGlasses', slot: 'face', name: 'Star Shades' },
  { id: 'moustache', slot: 'face', name: 'Curly Moustache' },
  { id: 'bowTie', slot: 'neck', name: 'Bow Tie' },

  { id: 'cap', slot: 'hat', name: 'Rookie Cap', need: 'pk_first_game' },
  { id: 'clownNose', slot: 'face', name: 'Clown Nose', need: 'pk_last' },
  { id: 'partyHat', slot: 'hat', name: 'Party Hat', need: 'pk_first_win' },
  { id: 'backpack', slot: 'back', name: 'Explorer’s Pack', need: 'pk_explorer' },
  { id: 'medal', slot: 'neck', name: 'Gold Medal', need: 'pk_triple' },
  { id: 'lei', slot: 'neck', name: 'Flower Lei', need: 'pk_ten' },
  { id: 'discoBall', slot: 'aura', name: 'Disco Ball', need: 'pk_big' },
  { id: 'flameHair', slot: 'hat', name: 'Hair on Fire', need: 'pk_streak' },
  { id: 'stars', slot: 'aura', name: 'Orbiting Stars', need: 'pk_ten_wins' },
  { id: 'ufo', slot: 'aura', name: 'Pet UFO', need: 'pk_fifty' },
  { id: 'rainbow', slot: 'aura', name: 'Rainbow Rings', need: 'pk_collector' },
  { id: 'boa', slot: 'neck', name: 'Feather Boa', need: 'pk_dressed' },
  { id: 'camera', slot: 'neck', name: 'Flash Camera', need: 'pk_photo' },

  { id: 'safari', slot: 'hat', name: 'Safari Hat', need: 'sk_fast_find' },
  { id: 'fog', slot: 'aura', name: 'Personal Raincloud', need: 'sk_long_hide' },
  { id: 'groucho', slot: 'face', name: 'Perfect Disguise', need: 'sk_win' },
  { id: 'thirdEye', slot: 'face', name: 'Third Eye', need: 'sk_curse' },

  { id: 'gradCap', slot: 'hat', name: 'Graduation Cap', need: 'wk_sharp' },
  { id: 'ninjaMask', slot: 'face', name: 'Ninja Mask', need: 'wk_enigma' },
  { id: 'wizardHat', slot: 'hat', name: 'Wizard Hat', need: 'wk_win' },

  { id: 'beret', slot: 'hat', name: 'Beret', need: 'bd_win' },
  { id: 'pencil', slot: 'back', name: 'Giant Pencil', need: 'bd_miser' },
  { id: 'monocle', slot: 'face', name: 'Monocle', need: 'bd_eye' },
  { id: 'frame', slot: 'back', name: 'Gilded Frame', need: 'bd_sweep' },

  { id: 'goldChain', slot: 'neck', name: 'Unbroken Chain', need: 'cc_hunch' },
  { id: 'ghost', slot: 'aura', name: 'Pet Ghost', need: 'cc_saboteur' },
  { id: 'siren', slot: 'hat', name: 'Flashing Siren', need: 'cc_dragnet' },

  { id: 'deerstalker', slot: 'hat', name: 'Detective’s Cap', need: 'sa_detective' },
  { id: 'fedora', slot: 'hat', name: 'Fedora', need: 'sa_escape' },
  { id: 'halo', slot: 'hat', name: 'Halo', need: 'sa_hotseat' },
  { id: 'judgeWig', slot: 'hat', name: 'Judge’s Wig', need: 'sa_win' },

  { id: 'bubblePipe', slot: 'face', name: 'Bubble Pipe', need: 'ph_wordy' },
  { id: 'quillCap', slot: 'hat', name: 'Feathered Cap', need: 'ph_author' },
  { id: 'cardRuff', slot: 'neck', name: 'Card Collar', need: 'ph_puzzler' },
  { id: 'speech', slot: 'aura', name: 'Speech Bubble', need: 'ph_lines' },

  { id: 'hardHat', slot: 'hat', name: 'Hard Hat', need: 'bt_win' },
  { id: 'windupKey', slot: 'back', name: 'Wind-Up Key', need: 'bt_stock' },
  { id: 'potatoHat', slot: 'hat', name: 'Hot Potato', need: 'bt_potato' },
  { id: 'goggles', slot: 'face', name: 'Pilot Goggles', need: 'bt_driver' },
  { id: 'jetpack', slot: 'back', name: 'Jetpack', need: 'bt_double' },
  { id: 'angelWings', slot: 'back', name: 'Golden Wings', need: 'bt_clean' },

  { id: 'sword', slot: 'back', name: 'Rusty Sword', need: 'ks_first' },
  { id: 'cape', slot: 'back', name: 'Royal Cape', need: 'ks_win' },
  { id: 'dice', slot: 'hat', name: 'Lucky Dice', need: 'ks_double' },
  { id: 'gemCrown', slot: 'hat', name: 'Floating Crown', need: 'ks_five' },
  { id: 'demonWings', slot: 'back', name: 'Demon Wings', need: 'ks_slayer' },
  { id: 'arrow', slot: 'hat', name: 'Arrow Through the Head', need: 'ks_exact' },

  { id: 'tape', slot: 'face', name: 'Taped Shut', need: 'sl_mindreader' },
  { id: 'headphones', slot: 'hat', name: 'Headphones', need: 'sl_win' },
  { id: 'hearts', slot: 'aura', name: 'Floating Hearts', need: 'sl_crowd' },
  { id: 'broom', slot: 'back', name: 'Broomstick', need: 'sl_sweep' },
  { id: 'heartGlasses', slot: 'face', name: 'Heart Shades', need: 'sl_hearts' },
  { id: 'lifeRing', slot: 'neck', name: 'Life Ring', need: 'sl_thanked' },

  { id: 'compass', slot: 'neck', name: 'Brass Compass', need: 'mm_safe' },
  { id: 'twoFace', slot: 'face', name: 'Two-Faced Mask', need: 'mm_coin' },
  { id: 'knightHelm', slot: 'hat', name: 'Knight’s Helm', need: 'mm_win' },
  { id: 'raven', slot: 'aura', name: 'Pet Raven', need: 'mm_traitor' },
  { id: 'nameTag', slot: 'neck', name: 'Name Tag', need: 'mm_scout' },

  { id: 'propeller', slot: 'hat', name: 'Propeller Cap', need: 'fc_foreman' },
  { id: 'giftHat', slot: 'hat', name: 'Special Delivery', need: 'fc_clean' },
  { id: 'lightning', slot: 'aura', name: 'Live Wire', need: 'fc_rush' },
  { id: 'shoppingBag', slot: 'back', name: 'Shopping Bags', need: 'fc_shop' },
  { id: 'nightcap', slot: 'hat', name: 'Nightcap', need: 'fc_comeback' },
];
export const COSMETIC_BY_ID: Record<string, CosmeticDef> = Object.fromEntries(COSMETICS.map((c) => [c.id, c]));
/** Achievement id → what it unlocks. */
export const REWARD_OF: Record<string, CosmeticDef> = Object.fromEntries(COSMETICS.filter((c) => c.need).map((c) => [c.need!, c]));
export const tierOf = (c: CosmeticDef) => (c.need ? (ACHIEVEMENT_BY_ID[c.need]?.tier ?? 1) : 0);
export const FREE_COSMETICS = COSMETICS.filter((c) => !c.need);

/** Keeps at most one known item per slot, in slot order. `has` (achievement ids) also drops anything not unlocked. */
export function cleanLook(raw: unknown, has?: Record<string, unknown>): string[] {
  if (!Array.isArray(raw)) return [];
  const bySlot = new Map<CosmeticSlot, string>();
  for (const id of raw.slice(0, 20)) {
    const c = typeof id === 'string' && Object.hasOwn(COSMETIC_BY_ID, id) ? COSMETIC_BY_ID[id] : undefined;
    if (c && (!has || !c.need || Object.hasOwn(has, c.need))) bySlot.set(c.slot, c.id);
  }
  return COSMETIC_SLOTS.map((s) => bySlot.get(s.id)).filter((x): x is string => !!x);
}

/** Zoning Out and Silent Witness are off the shelf, so nothing to wear is locked behind them. */
export const UNREWARDED = ACHIEVEMENTS.filter((a) => !REWARD_OF[a.id]);
