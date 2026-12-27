// Things that last between runs: goals, what they unlock, and the spice ladder
// (difficulty levels). The profile is the Stats object saved under
// `sunpaw:stats`; a run never changes it directly. After every action the UI
// compares the run before and after with `progress`, which returns the new
// profile and what was just completed.

import { BACKPACKS, CHAPTERS, MAX_SPICE, RELICS, type ChapterId } from './data';
import { chapterOf, depthOf, isEndless, spiceOf, type Run, type Stats } from './engine';

/** Kinds of enemy to beat for the naturalist goal. */
export const NATURALIST = 12;

export interface GoalDef {
  id: string;
  name: string;
  text: string;
}

/** In rough order of when a new player meets them. Rewards are found from the ids (relics, backpacks, spice). */
export const GOALS: GoalDef[] = [
  { id: 'elite', name: 'Elite hunter', text: 'Defeat an elite.' },
  { id: 'quick', name: 'Quick snack', text: 'Win a fight on its first turn.' },
  { id: 'four', name: 'Four of a kind', text: 'Play a Four of a kind.' },
  { id: 'gold', name: 'Honey money', text: 'Hold 200 gold at once.' },
  { id: 'naturalist', name: 'Pest naturalist', text: `Defeat ${NATURALIST} different kinds of pests, over any number of runs.` },
  { id: 'captain', name: 'Drum him out', text: 'Beat the Rat Captain.' },
  { id: 'king', name: 'Royal visit', text: 'Reach the Rat King.' },
  { id: 'win', name: 'Honey home', text: 'Beat the Rat King.' },
  { id: 'kraken', name: 'Eight arms down', text: 'Beat the Old Kraken.' },
  { id: 'hornet', name: 'Busy bear', text: 'Beat the Hornet Queen.' },
  { id: 'mudjaw', name: 'Dinner guest', text: 'Beat Old Mudjaw.' },
  { id: 'deep', name: 'Deeper still', text: 'Reach depth 2 in an endless run.' },
  { id: 'spice3', name: 'Hot paws', text: 'Beat a boss on spice 3 or higher.' },
  { id: 'spice10', name: 'Sun bear legend', text: 'Beat a boss on spice 10.' },
];

/** Goals for beating a boss, by enemy id. The Rat King's is older and also has a goal for reaching him. */
const BOSS_GOALS: Record<string, string> = { 'rat-captain': 'captain', 'hollow-king': 'win', 'old-kraken': 'kraken', 'hornet-queen': 'hornet', mudjaw: 'mudjaw' };

export const goalById = (id: string) => GOALS.find((g) => g.id === id)!;

/** What a goal unlocks, in words. */
export function rewardsOf(goal: string): string[] {
  const out: string[] = [];
  for (const r of RELICS) if (r.unlock === goal) out.push(`${r.name} (relic)`);
  for (const b of BACKPACKS) if (b.unlock === goal) out.push(`${b.name} (backpack)`);
  if (goal === 'spice10') out.push('A golden crown on the title screen');
  return out;
}

/** How many chapters story mode offers: the first, then one more each time the last open one's boss is beaten. */
export const chaptersOpen = (s: Stats) => Math.max(1, Math.min(CHAPTERS.length, s.chapters ?? 1));

/** The chapters beaten in a story run. Endless mode picks from these, and opens with the first. */
export const chaptersBeaten = (s: Stats): ChapterId[] => CHAPTERS.map((c) => c.id).filter((id) => (s.beatenChapters ?? []).includes(id));

export const goalsDone = (s: Stats) => new Set(s.goals ?? []);

/** Highest spice level you may pick. */
export const spiceUnlocked = (s: Stats) => s.spice ?? 0;

/** Unlockable relics that are now in the pool. */
export const unlockedRelics = (s: Stats) => {
  const done = goalsDone(s);
  return RELICS.filter((r) => r.unlock && done.has(r.unlock)).map((r) => r.id);
};

export const backpackOpen = (s: Stats, id: string) => {
  const b = BACKPACKS.find((x) => x.id === id);
  return !!b && (!b.unlock || goalsDone(s).has(b.unlock));
};

/** Fills in what older profiles had already earned before goals, spice and chapters existed. */
export function migrateProfile(s: Stats): Stats {
  const goals = new Set(s.goals ?? []);
  if (s.chapters === undefined) {
    // Until chapters came, every boss was the Rat King.
    const endlessDeep = (s.bestEndless ?? 0) > 12;
    if (s.bestFloor >= 12 || endlessDeep || s.wins > 0) goals.add('king');
    if (s.wins > 0 || endlessDeep) goals.add('win');
    if (endlessDeep) goals.add('deep');
  }
  for (const id of s.beaten ?? []) if (BOSS_GOALS[id]) goals.add(BOSS_GOALS[id]);
  const won = goals.has('win');
  // Whoever has played keeps the sewer, and whoever beat its king may sail on.
  const chapters = s.chapters ?? (won ? 3 : s.runs > 0 ? 2 : 1);
  // Which chapters were beaten wasn't kept at first. A story win opens the next chapter, so count
  // the bosses beaten before the newest open one. The last chapter opens nothing: go by its boss.
  const beatenChapters =
    s.beatenChapters ??
    CHAPTERS.filter((c, i) => (i < chapters - 1 || i === CHAPTERS.length - 1) && goals.has(BOSS_GOALS[c.boss])).map((c) => c.id);
  const tipsSeen = s.tipsSeen ?? s.runs > 0;
  return { ...s, beatenChapters, tipsSeen, goals: GOALS.map((g) => g.id).filter((id) => goals.has(id)), spice: Math.max(s.spice ?? 0, won ? 1 : 0), chapters };
}

export interface Progress {
  stats: Stats;
  /** Goals completed by this action. */
  done: string[];
  /** A spice level unlocked by this action. */
  spice?: number;
  /** The chapter opened by this action, as its place in CHAPTERS. */
  chapter?: number;
}

/** Compares a run before and after one action and records goals and spice unlocks. */
export function progress(prev: Run, next: Run, stats: Stats): Progress {
  const pb = prev.battle;
  const fell = prev.screen === 'battle' && next.screen !== 'battle' && next.screen !== 'over' && !!next.battle && next.battle.enemy.hp <= 0;
  const bossFell = fell && !!pb?.boss;
  const spice = spiceOf(next);
  const king = pb?.enemy.id === 'hollow-king';
  const checks: Record<string, boolean> = {
    elite: fell && !!pb?.elite,
    quick: fell && next.battle?.turn === 1,
    four: (next.hands?.['Four of a kind'] ?? 0) > 0,
    gold: next.gold >= 200,
    king: (next.screen === 'battle' && next.battle?.enemy.id === 'hollow-king') || (bossFell && king),
    deep: depthOf(next) >= 1,
    spice3: bossFell && spice >= 3,
    spice10: bossFell && spice >= 10,
  };
  if (bossFell && BOSS_GOALS[pb!.enemy.id]) checks[BOSS_GOALS[pb!.enemy.id]] = true;
  let out = stats;
  // Kinds of enemy beaten, across runs.
  const kind = fell ? pb!.enemy.id : null;
  if (kind && !(out.beaten ?? []).includes(kind)) out = { ...out, beaten: [...(out.beaten ?? []), kind] };
  checks.naturalist = (out.beaten?.length ?? 0) >= NATURALIST;
  const had = goalsDone(stats);
  const done = GOALS.map((g) => g.id).filter((id) => checks[id] && !had.has(id));
  if (done.length) out = { ...out, goals: [...(out.goals ?? []), ...done] };
  let unlocked: number | undefined;
  let chapter: number | undefined;
  if (bossFell) {
    out = { ...out, bestSpice: Math.max(out.bestSpice ?? -1, spice) };
    if (spice >= spiceUnlocked(out) && spice < MAX_SPICE) {
      unlocked = spice + 1;
      out = { ...out, spice: unlocked };
    }
    const here = chapterOf(next).id;
    if (!isEndless(next) && !chaptersBeaten(out).includes(here)) out = { ...out, beatenChapters: [...(out.beatenChapters ?? []), here] };
    const open = chaptersOpen(out);
    if (!isEndless(next) && open < CHAPTERS.length && CHAPTERS.indexOf(chapterOf(next)) === open - 1) {
      chapter = open;
      out = { ...out, chapters: open + 1 };
    }
  }
  return { stats: out, done, spice: unlocked, chapter };
}
