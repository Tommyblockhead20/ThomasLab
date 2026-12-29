// Achievements shared by the server and phone/TV views.
// Tune numeric thresholds in ACHIEVEMENT_TARGETS below: both server checks and UI text update together.
import type { GameId } from './types';

export const ACHIEVEMENT_TARGETS = {
  pk_explorer_games: 5,
  pk_triple_games: 3,
  pk_regular_games: 10,
  pk_veteran_games: 50,
  pk_total_wins: 10,
  pk_streak_wins: 3,
  pk_big_room: 8,
  pk_last_room: 4,
  pk_collection: 25,
  /** Players, and how close second place has to be (as a share of the winner's score), for a photo finish. */
  pk_photo_room: 3,
  pk_photo_pct: 98,
  /** Players needed before winning a game counts for that game's "win it" achievement. */
  win_min_players: 3,

  sk_long_hide_score: 1000,
  sk_fast_find_mins: 6,
  sk_curses: 3,

  wk_coop_pct: 75,
  wk_sharp_pct: 70,
  wk_sharp_min_asked: 6,
  wk_enigma_max_pct: 25,
  wk_enigma_min_featured: 3,

  bd_miser_ink_pct: 60,
  bd_eye_pct: 75,
  bd_eye_min_hits: 4,
  bd_sweep_min_guessers: 3,

  sa_escape_max_votes: 1,
  sa_detective_cases: 2,

  sw_judge_min_rounds: 3,

  /** Votes in one game of Mordred before a voting record means anything. */
  mm_min_votes: 6,
  mm_traitor_traps: 2,

  ph_stars_min: 4,
  ph_line_min_votes: 2,
  ph_puzzler_solved: 5,
  ph_wordy_words: 80,
  ph_quotable_lines: 4,

  zo_tycoon_cash: 60,
  zo_shark_auctions: 3,

  bt_wins: 3,
  bt_heated_wins: 2,
  bt_min_field: 4,

  ks_ladder: 5,
  ks_slayer_dethrones: 3,
  ks_pin_miles: 25,
  sl_sweep_turns: 4,
  sl_hearts: 8,
  sl_thanks: 3,

  fc_min_shifts: 3,
  fc_rush_revenue: 20,
  fc_shop_upgrades: 5,
} as const;

const T = ACHIEVEMENT_TARGETS;

/** Current target value for numeric achievements (used if grandfathering is ever turned off after a rebalance). */
export const ACHIEVEMENT_NUMERIC_TARGET: Partial<Record<string, { target: number; lowerIsBetter?: boolean }>> = {
  pk_explorer: { target: T.pk_explorer_games },
  pk_triple: { target: T.pk_triple_games },
  pk_ten: { target: T.pk_regular_games },
  pk_fifty: { target: T.pk_veteran_games },
  pk_ten_wins: { target: T.pk_total_wins },
  pk_collector: { target: T.pk_collection },
  sk_long_hide: { target: T.sk_long_hide_score },
  sk_fast_find: { target: T.sk_fast_find_mins * 60, lowerIsBetter: true },
  wk_sharp: { target: T.wk_sharp_pct },
  wk_enigma: { target: T.wk_enigma_max_pct, lowerIsBetter: true },
  bd_miser: { target: T.bd_miser_ink_pct },
  bd_eye: { target: T.bd_eye_pct },
  sa_escape: { target: T.sa_escape_max_votes, lowerIsBetter: true },
  sa_detective: { target: T.sa_detective_cases },
  sk_curse: { target: T.sk_curses },
  mm_traitor: { target: T.mm_traitor_traps },
  ph_lines: { target: T.ph_quotable_lines },
  sl_hearts: { target: T.sl_hearts },
  sl_thanked: { target: T.sl_thanks },
  fc_shop: { target: T.fc_shop_upgrades },
  ph_puzzler: { target: T.ph_puzzler_solved },
  ph_wordy: { target: T.ph_wordy_words },
  zo_tycoon: { target: T.zo_tycoon_cash },
  zo_shark: { target: T.zo_shark_auctions },
  bt_double: { target: T.bt_wins },
  ks_five: { target: T.ks_ladder },
  ks_slayer: { target: T.ks_slayer_dethrones },
  sl_sweep: { target: T.sl_sweep_turns },
  fc_rush: { target: T.fc_rush_revenue },
};

export interface AchievementDef {
  id: string;
  /** Game this belongs to, or 'pack' for cross-game milestones. */
  game: GameId | 'pack';
  title: string;
  /** Shown until it is earned: a nudge, not the recipe. */
  hint: string;
  /** Exactly what it takes. Shown once earned. */
  desc: string;
  icon: string;
  /** How hard it is: 1 easy, 2 takes some doing, 3 hard. Harder ones unlock fancier cosmetics (see cosmetics.ts). */
  tier: 1 | 2 | 3;
}

export type EarnedAchievement = string | { id: string; value?: number };

export const ACHIEVEMENTS: AchievementDef[] = [
  // Pack-wide
  { id: 'pk_first_win', game: 'pack', title: 'First Crown', hint: 'Come out on top.', desc: 'Win a multiplayer game.', icon: '🥇', tier: 1 },
  { id: 'pk_explorer', game: 'pack', title: 'All-Rounder', hint: 'Try a bit of everything.', desc: `Play ${T.pk_explorer_games} different games in the pack.`, icon: '🎪', tier: 2 },
  { id: 'pk_triple', game: 'pack', title: 'Triple Threat', hint: 'Win in more than one way.', desc: `Win across ${T.pk_triple_games} different games in the pack.`, icon: '🎉', tier: 2 },
  { id: 'pk_first_game', game: 'pack', title: 'Warm-Up', hint: 'See one through to the end.', desc: 'Finish your first game.', icon: '🎈', tier: 1 },
  { id: 'pk_last', game: 'pack', title: 'Wooden Spoon', hint: 'Somebody has to be.', desc: `Finish dead last with ${T.pk_last_room}+ players. It happens.`, icon: '🥄', tier: 1 },
  { id: 'pk_ten', game: 'pack', title: 'Regular', hint: 'Keep coming back.', desc: `Finish ${T.pk_regular_games} games.`, icon: '🎟️', tier: 2 },
  { id: 'pk_big', game: 'pack', title: 'Life of the Party', hint: 'Win over a packed room.', desc: `Win a game with ${T.pk_big_room}+ players.`, icon: '🎊', tier: 3 },
  { id: 'pk_ten_wins', game: 'pack', title: 'Trophy Cabinet', hint: 'Make winning a habit.', desc: `Win ${T.pk_total_wins} games.`, icon: '🏆', tier: 3 },
  { id: 'pk_streak', game: 'pack', title: 'On Fire', hint: 'Don’t let it go out.', desc: `Win ${T.pk_streak_wins} ranked games in a row.`, icon: '🔥', tier: 3 },
  { id: 'pk_fifty', game: 'pack', title: 'Party Animal', hint: 'Never go home.', desc: `Finish ${T.pk_veteran_games} games.`, icon: '🛸', tier: 3 },
  { id: 'pk_collector', game: 'pack', title: 'Overachiever', hint: 'Collect nearly everything else.', desc: `Earn ${T.pk_collection} other achievements.`, icon: '🌈', tier: 3 },
  { id: 'pk_dressed', game: 'pack', title: 'Fashion Statement', hint: 'Leave nothing in the closet.', desc: 'Finish a game wearing something in every slot.', icon: '👗', tier: 1 },
  { id: 'pk_photo', game: 'pack', title: 'Photo Finish', hint: 'Win by a whisker.', desc: `Win a ${T.pk_photo_room}+ player game with second place within ${100 - T.pk_photo_pct}% of your score.`, icon: '📸', tier: 3 },

  // Seektopia
  { id: 'sk_win', game: 'seektopia', title: 'Master of Disguise', hint: 'Win a game.', desc: 'Win a game of Seektopia.', icon: '🧭', tier: 1 },
  { id: 'sk_long_hide', game: 'seektopia', title: 'Needle in a Haystack', hint: 'Hide really, really well.', desc: `Score ${T.sk_long_hide_score.toLocaleString()}+ hiding points in a single round.`, icon: '🌫️', tier: 3 },
  { id: 'sk_fast_find', game: 'seektopia', title: 'Bloodhound', hint: 'Sniff someone out fast.', desc: `As a seeker, find the hider in under ${T.sk_fast_find_mins} minutes of search time.`, icon: '🐕', tier: 2 },
  { id: 'sk_curse', game: 'seektopia', title: 'Evil Eye', hint: 'Make the seekers miserable.', desc: `As the hider, cast ${T.sk_curses}+ curses in a single round.`, icon: '🧿', tier: 2 },

  // Who Knew?
  { id: 'wk_win', game: 'whoknew', title: 'Mind Reader', hint: 'Know the room best.', desc: `Win Who Knew? against 2+ rivals, or score ${T.wk_coop_pct}%+ in co-op mode.`, icon: '🔮', tier: 1 },
  { id: 'wk_sharp', game: 'whoknew', title: 'Inner Circle', hint: 'Hardly miss a question.', desc: `Get at least ${T.wk_sharp_pct}% of questions right in a game (${T.wk_sharp_min_asked}+ asked).`, icon: '🧠', tier: 2 },
  { id: 'wk_enigma', game: 'whoknew', title: 'Closed Book', hint: 'Keep them guessing about you.', desc: `Keep the room to ${T.wk_enigma_max_pct}% or lower on questions about you (${T.wk_enigma_min_featured}+ featured).`, icon: '🕶️', tier: 2 },

  // Barely Drawn
  { id: 'bd_miser', game: 'barelydrawn', title: 'One-Line Wonder', hint: 'Say a lot with very little ink.', desc: `Have at least half the room get your drawing with ${T.bd_miser_ink_pct}%+ ink left.`, icon: '🖋️', tier: 2 },
  { id: 'bd_eye', game: 'barelydrawn', title: 'Art Critic', hint: 'Have an eye for other people’s art.', desc: `Guess at least ${T.bd_eye_pct}% of other players’ drawings right (${T.bd_eye_min_hits}+ correct).`, icon: '👁️', tier: 2 },
  { id: 'bd_sweep', game: 'barelydrawn', title: 'Gallery Favorite', hint: 'Draw something nobody could miss.', desc: `Have every guesser get one of your drawings right (${T.bd_sweep_min_guessers}+ guessers).`, icon: '🖼️', tier: 3 },
  { id: 'bd_win', game: 'barelydrawn', title: 'Starving Artist', hint: 'Win a game.', desc: `Win Barely Drawn (${T.win_min_players}+ players).`, icon: '🎨', tier: 1 },

  // Chain of Custody
  { id: 'cc_hunch', game: 'chain', title: 'Unbroken Chain', hint: 'Get it right first time, together.', desc: 'Solve a case on the first accusation with a unanimous Good-team vote.', icon: '🔗', tier: 2 },
  { id: 'cc_saboteur', game: 'chain', title: 'Ghost in the Chain', hint: 'Be bad without a trace.', desc: 'Win on the Evil team while drawing zero votes against you in the hunt.', icon: '🕵️', tier: 3 },
  { id: 'cc_dragnet', game: 'chain', title: 'Internal Affairs', hint: 'Miss the first shot, not the rest.', desc: 'Miss the lineup accusation, then personally name every Evil player to win the hunt.', icon: '🚔', tier: 3 },

  // Sketchy Alibi
  { id: 'sa_escape', game: 'sketchyalibi', title: 'Airtight Alibi', hint: 'Get away with it.', desc: `Escape as the culprit with at most ${T.sa_escape_max_votes} vote against you.`, icon: '🎭', tier: 2 },
  { id: 'sa_detective', game: 'sketchyalibi', title: 'Not Buying It', hint: 'See through the lies more than once.', desc: `Vote for the true culprit in ${T.sa_detective_cases} or more cases in a single game.`, icon: '🔎', tier: 2 },
  { id: 'sa_hotseat', game: 'sketchyalibi', title: 'Cleared in the Hot Seat', hint: 'Be above suspicion.', desc: 'Be innocent, draw zero votes, and see the culprit caught.', icon: '😇', tier: 2 },
  { id: 'sa_win', game: 'sketchyalibi', title: 'Smooth Talker', hint: 'Win a game.', desc: `Win Sketchy Alibi (${T.win_min_players}+ players).`, icon: '🎭', tier: 1 },

  // Silent Witness
  { id: 'sw_hero', game: 'silentwitness', title: 'Code of Silence', hint: 'Tell the truth without being caught at it.', desc: 'Win as the True Witness without the culprit uncovering you.', icon: '🤐', tier: 2 },
  { id: 'sw_frame', game: 'silentwitness', title: 'Perfect Frame', hint: 'Make the lie stick.', desc: 'Get your framed decoy arrested as False Witness, or snipe the True Witness when caught.', icon: '🤥', tier: 2 },
  { id: 'sw_judge', game: 'silentwitness', title: 'True Believer', hint: 'Trust the right voice throughout.', desc: `As an Investigator, back the True Witness in all ${T.sw_judge_min_rounds}+ rounds and convict the culprit.`, icon: '⚖️', tier: 2 },

  // Plotpourri
  { id: 'ph_author', game: 'plothand', title: 'Bestseller', hint: 'Write the room’s favorite.', desc: `Win a voted story round (${T.ph_stars_min}+ stars in 2-team mode) or write the top-voted pass-along line.`, icon: '📖', tier: 2 },
  { id: 'ph_puzzler', game: 'plothand', title: 'Card Shark', hint: 'Have a way with word cards.', desc: `Solve ${T.ph_puzzler_solved} or more word-card minigames in one game.`, icon: '🧩', tier: 2 },
  { id: 'ph_wordy', game: 'plothand', title: 'Page Turner', hint: 'Have plenty to say.', desc: `Write ${T.ph_wordy_words} or more words across a game of Plotpourri.`, icon: '✒️', tier: 1 },
  { id: 'ph_lines', game: 'plothand', title: 'Quotable', hint: 'Be funny more than once.', desc: `Have ${T.ph_quotable_lines}+ of your lines voted among the best in a single round.`, icon: '💬', tier: 2 },

  // Zoning Out
  { id: 'zo_tycoon', game: 'zoning', title: 'Town Tycoon', hint: 'Finish rich.', desc: `Finish a game of Zoning Out with $${T.zo_tycoon_cash}M or more.`, icon: '🏙️', tier: 1 },
  { id: 'zo_planner', game: 'zoning', title: 'Master Planner', hint: 'Win with everything going to plan.', desc: 'Complete your secret planning goal and take 1st place (3+ players).', icon: '📐', tier: 3 },
  { id: 'zo_shark', game: 'zoning', title: 'Bidding War Baron', hint: 'Refuse to be outbid.', desc: `Win ${T.zo_shark_auctions} or more contested plot auctions in a single game.`, icon: '🔨', tier: 2 },

  // Botched
  { id: 'bt_double', game: 'botched', title: 'Dynasty', hint: 'Win, and win, and win again.', desc: `Win ${T.bt_wins}+ events in one game (${T.bt_heated_wins}+ when heats are on).`, icon: '🏆', tier: 3 },
  { id: 'bt_stock', game: 'botched', title: 'Less Is More', hint: 'Win without the extras.', desc: `Win a ${T.bt_min_field}+ robot event with at most 1 extra part bolted on.`, icon: '🔧', tier: 2 },
  { id: 'bt_clean', game: 'botched', title: 'Scratch-Free', hint: 'Win without a mishap.', desc: `Win a ${T.bt_min_field}+ robot game overall with zero mishaps across every event.`, icon: '🛡️', tier: 3 },
  { id: 'bt_win', game: 'botched', title: 'Certified Mechanic', hint: 'Win a game.', desc: `Win a game of Botched (${T.win_min_players}+ players).`, icon: '👷', tier: 1 },
  { id: 'bt_potato', game: 'botched', title: 'Too Hot to Handle', hint: 'Outlast the potato.', desc: `Be the last one rolling in Hot Potato (${T.bt_min_field}+ robots).`, icon: '🥔', tier: 2 },
  { id: 'bt_driver', game: 'botched', title: 'Hands On', hint: 'Take matters into your own hands.', desc: `Win an event you drove by remote control (${T.bt_min_field}+ robots).`, icon: '🎮', tier: 2 },

  // King of the Skill
  { id: 'ks_five', game: 'kingskill', title: 'Undisputed Reign', hint: 'Climb the whole ladder.', desc: `Survive all ${T.ks_ladder} ladder questions in a single turn on the hill (3+ players).`, icon: '👑', tier: 3 },
  { id: 'ks_double', game: 'kingskill', title: 'High Roller', hint: 'Take the gamble and win it.', desc: 'Win a Double-or-Nothing jackpot question on the hill (3+ players).', icon: '🎲', tier: 2 },
  { id: 'ks_slayer', game: 'kingskill', title: 'Regicide', hint: 'Make a habit of toppling kings.', desc: `Dethrone ${T.ks_slayer_dethrones} or more kings in a single game.`, icon: '🗡️', tier: 3 },
  { id: 'ks_exact', game: 'kingskill', title: 'Bullseye', hint: 'Don’t just get close.', desc: `Get a number question exactly right, or drop a map pin within ${T.ks_pin_miles} miles.`, icon: '🎯', tier: 2 },
  { id: 'sl_mindreader', game: 'sayless', title: 'Mind Reader', hint: 'Need hardly any words.', desc: 'Guess a Say Less secret after a single sentence.', icon: '🔮', tier: 2 },
  { id: 'sl_crowd', game: 'sayless', title: 'Crowd Pleaser', hint: 'Get through to everybody.', desc: 'As talker, get every guesser to the answer (4+ players).', icon: '🗣️', tier: 2 },
  { id: 'sl_sweep', game: 'sayless', title: 'Clean Sweep', hint: 'Miss nothing.', desc: `Guess every secret you heard in a game (${T.sl_sweep_turns}+ secrets).`, icon: '🧹', tier: 2 },
  { id: 'ks_first', game: 'kingskill', title: 'Pretender to the Throne', hint: 'Take the crown.', desc: 'Dethrone a king.', icon: '⚔️', tier: 1 },
  { id: 'ks_win', game: 'kingskill', title: 'Long Live the King', hint: 'Win a game.', desc: `Win King of the Skill (${T.win_min_players}+ players).`, icon: '🏰', tier: 1 },
  { id: 'sl_win', game: 'sayless', title: 'Good Listener', hint: 'Win a game.', desc: `Win Say Less (${T.win_min_players}+ players).`, icon: '🎧', tier: 1 },
  { id: 'sl_hearts', game: 'sayless', title: 'Heartthrob', hint: 'Be loved for your words.', desc: `Get ${T.sl_hearts}+ hearts on your clues in one game.`, icon: '💘', tier: 2 },
  { id: 'sl_thanked', game: 'sayless', title: 'Lifesaver', hint: 'Be the one who saved them.', desc: `Have ${T.sl_thanks}+ people pick your clues as the best on one secret.`, icon: '🛟', tier: 2 },

  // Minions of Mordred
  { id: 'mm_safe', game: 'mordred', title: 'The Straight and Narrow', hint: 'Never vote for a trap.', desc: `Vote for a safe way every single time in Minions of Mordred, at least ${T.mm_min_votes} times.`, icon: '🧭', tier: 2 },
  { id: 'mm_coin', game: 'mordred', title: 'Both Sides Now', hint: 'Keep them guessing.', desc: `Vote for traps exactly as often as safe ways in a game of Minions of Mordred, with at least ${T.mm_min_votes} votes.`, icon: '⚖️', tier: 2 },
  { id: 'mm_win', game: 'mordred', title: 'Knight in Shining Armor', hint: 'Do Arthur proud.', desc: 'Win Minions of Mordred as a true knight.', icon: '🛡️', tier: 1 },
  { id: 'mm_traitor', game: 'mordred', title: 'Bird of Ill Omen', hint: 'Be the reason they lost.', desc: `Win as a Minion of Mordred with the party walking into ${T.mm_traitor_traps}+ of your traps.`, icon: '🐦‍⬛', tier: 3 },
  { id: 'mm_scout', game: 'mordred', title: 'Name Dropper', hint: 'Get to know your scout.', desc: 'Play the card that names your scout.', icon: '🏷️', tier: 1 },

  // Toy Works
  { id: 'fc_foreman', game: 'factory', title: 'Shift Foreman', hint: 'Win a game.', desc: 'Win a series of Toy Works outright.', icon: '🏭', tier: 1 },
  { id: 'fc_clean', game: 'factory', title: 'Zero Late Fees', hint: 'Never keep a customer waiting.', desc: `Finish a ${T.fc_min_shifts}+ shift series with positive revenue every shift and zero expired orders.`, icon: '📦', tier: 2 },
  { id: 'fc_rush', game: 'factory', title: 'Peak Output', hint: 'Have one huge shift.', desc: `Earn ${T.fc_rush_revenue} or more revenue on your floor in a single shift.`, icon: '⚡', tier: 3 },
  { id: 'fc_shop', game: 'factory', title: 'Shopaholic', hint: 'Spend it while you’ve got it.', desc: `Finish a Next day series owning ${T.fc_shop_upgrades}+ upgrades.`, icon: '🛍️', tier: 2 },
  { id: 'fc_comeback', game: 'factory', title: 'Burning the Midnight Oil', hint: 'Turn it around overnight.', desc: 'Win a Next day series after going into the last day behind.', icon: '🌙', tier: 2 },
];

export const ACHIEVEMENT_BY_ID: Record<string, AchievementDef> = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));

/** What to say about an achievement: a hint until it is earned, then the whole story. */
export const achievementText = (a: AchievementDef, earned: boolean) => (earned ? a.desc : a.hint);

export function achievementsForGame(gameId: GameId): AchievementDef[] {
  return ACHIEVEMENTS.filter((a) => a.game === gameId);
}

/** Won outright in a room of `win_min_players` or more: worked out in one place for games with no better "win" achievement. */
export const WIN_ACHIEVEMENT: Partial<Record<GameId, string>> = { barelydrawn: 'bd_win', sketchyalibi: 'sa_win', botched: 'bt_win', kingskill: 'ks_win', sayless: 'sl_win' };

/** Pack achievements one finished game can earn by itself, so guests (whose history isn't saved) can get them too. */
export function singleGameAchievements(rank: number, of: number, last: boolean): string[] {
  const won = rank === 1 && of > 1;
  return ['pk_first_game', ...(won ? ['pk_first_win'] : []), ...(won && of >= T.pk_big_room ? ['pk_big'] : []), ...(rank > 0 && last && of >= T.pk_last_room ? ['pk_last'] : [])];
}
