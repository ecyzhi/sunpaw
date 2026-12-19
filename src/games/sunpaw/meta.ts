// Things that last between runs: goals, what they unlock, and the spice ladder
// (difficulty levels). The profile is the Stats object saved under
// `sunpaw:stats`; a run never changes it directly. After every action the UI
// compares the run before and after with `progress`, which returns the new
// profile and what was just completed.

import { BACKPACKS, MAX_SPICE, RELICS } from './data';
import { depthOf, spiceOf, type Run, type Stats } from './engine';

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
  { id: 'naturalist', name: 'Sewer naturalist', text: `Defeat ${NATURALIST} different kinds of pests, over any number of runs.` },
  { id: 'king', name: 'Royal visit', text: 'Reach the Rat King.' },
  { id: 'win', name: 'Honey home', text: 'Beat the Rat King.' },
  { id: 'deep', name: 'Deeper still', text: 'Reach depth 2 in an endless run.' },
  { id: 'spice3', name: 'Hot paws', text: 'Beat the Rat King on spice 3 or higher.' },
  { id: 'spice10', name: 'Sun bear legend', text: 'Beat the Rat King on spice 10.' },
];

export const goalById = (id: string) => GOALS.find((g) => g.id === id)!;

/** What a goal unlocks, in words. */
export function rewardsOf(goal: string): string[] {
  const out: string[] = [];
  if (goal === 'win') out.push('Spice levels');
  for (const r of RELICS) if (r.unlock === goal) out.push(`${r.name} (relic)`);
  for (const b of BACKPACKS) if (b.unlock === goal) out.push(`${b.name} (backpack)`);
  if (goal === 'spice10') out.push('A golden crown on the title screen');
  return out;
}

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

/** Fills in goals that older profiles had already earned before goals existed. */
export function migrateProfile(s: Stats): Stats {
  const goals = new Set(s.goals ?? []);
  const endlessDeep = (s.bestEndless ?? 0) > 12;
  if (s.bestFloor >= 12 || endlessDeep || s.wins > 0) goals.add('king');
  if (s.wins > 0 || endlessDeep) goals.add('win');
  if (endlessDeep) goals.add('deep');
  const spice = Math.max(s.spice ?? 0, goals.has('win') ? 1 : 0);
  return { ...s, goals: GOALS.map((g) => g.id).filter((id) => goals.has(id)), spice };
}

export interface Progress {
  stats: Stats;
  /** Goals completed by this action. */
  done: string[];
  /** A spice level unlocked by this action. */
  spice?: number;
}

/** Compares a run before and after one action and records goals and spice unlocks. */
export function progress(prev: Run, next: Run, stats: Stats): Progress {
  const pb = prev.battle;
  const fell = prev.screen === 'battle' && next.screen !== 'battle' && next.screen !== 'over' && !!next.battle && next.battle.enemy.hp <= 0;
  const bossFell = fell && !!pb?.boss;
  const spice = spiceOf(next);
  const checks: Record<string, boolean> = {
    elite: fell && !!pb?.elite,
    quick: fell && next.battle?.turn === 1,
    four: (next.hands?.['Four of a kind'] ?? 0) > 0,
    gold: next.gold >= 200,
    king: (next.screen === 'battle' && !!next.battle?.boss) || bossFell,
    win: bossFell,
    deep: depthOf(next) >= 1,
    spice3: bossFell && spice >= 3,
    spice10: bossFell && spice >= 10,
  };
  let out = stats;
  // Kinds of enemy beaten, across runs.
  const kind = fell ? pb!.enemy.id : null;
  if (kind && !(out.beaten ?? []).includes(kind)) out = { ...out, beaten: [...(out.beaten ?? []), kind] };
  checks.naturalist = (out.beaten?.length ?? 0) >= NATURALIST;
  const had = goalsDone(stats);
  const done = GOALS.map((g) => g.id).filter((id) => checks[id] && !had.has(id));
  if (done.length) out = { ...out, goals: [...(out.goals ?? []), ...done] };
  let unlocked: number | undefined;
  if (bossFell) {
    out = { ...out, bestSpice: Math.max(out.bestSpice ?? -1, spice) };
    if (spice >= spiceUnlocked(out) && spice < MAX_SPICE) {
      unlocked = spice + 1;
      out = { ...out, spice: unlocked };
    }
  }
  return { stats: out, done, spice: unlocked };
}
