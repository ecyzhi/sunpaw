// Game rules for the card game. Every function here takes a Run and changes
// it in place; the React side clones the run first, so the old state stays
// untouched. Randomness comes from a seeded generator stored in the run, so a
// saved run picks up exactly where it was.

import {
  CHAPTERS,
  ENEMIES,
  HANDS,
  KINGS,
  KING_CARDS,
  RELICS,
  chapterById,
  enemyById,
  kingById,
  relicById,
  type RelicDef,
  MAX_SPICE,
  type ChapterId,
  type HandName,
  type Intent,
  type KingId,
  type Mod,
  type Rarity,
  type Suit,
} from './data';

/** A change to HP, max HP or gold, shown as a chip. */
export interface Gain {
  kind: 'hp' | 'max' | 'gold';
  v: number;
}

export interface Card {
  id: number;
  s: Suit;
  r: number;
  /** Permanent bonus added to the base when it scores (from sharpening). */
  bonus: number;
  mod?: Mod;
  /** Times a Heart card can still raise max HP. */
  uses?: number;
}

export type NodeType = 'fight' | 'elite' | 'event' | 'camp' | 'shop' | 'treasure' | 'boss';
export interface MapNode {
  id: number;
  floor: number;
  col: number;
  type: NodeType;
  next: number[];
}

export interface Enemy {
  id: string;
  hp: number;
  max: number;
  blk: number;
  str: number;
  bleed: number;
  step: number;
  /** Gold it has stolen, given back when it is beaten. */
  stolen?: number;
  /** Damage you take each time you play a hand. */
  spikes?: number;
}

export interface Battle {
  enemy: Enemy;
  draw: Card[];
  disc: Card[];
  hand: Card[];
  plays: number;
  discs: number;
  blk: number;
  weak: number;
  /** Turns left of frail: Shields give 25% less block. Older saves don't have it. */
  frail?: number;
  dim: number;
  /** Cards missing from this turn's opening hand because of dim (shown as empty slots). */
  dimmed?: number;
  turn: number;
  playedThisTurn: number;
  playedThisFight: number;
  elite: boolean;
  boss: boolean;
  /** The Lonely Wraith's fight: elite gold and max HP, but no card or relic. */
  wraith?: boolean;
}

export interface Reward {
  gold: number;
  cards: Card[];
  cardTaken: boolean;
  relic: string | null;
  relicTaken: boolean;
  /** Max HP gained (the Lonely Wraith). */
  maxHp?: number;
  /** Endless: the boss fell, so leaving goes on into the next chapter. */
  nextDepth?: boolean;
}

export interface ShopItem {
  kind: 'card' | 'relic';
  card?: Card;
  relic?: string;
  price: number;
  sold: boolean;
}
export interface Shop {
  items: ShopItem[];
  removePrice: number;
  removeUsed: boolean;
  healPrice: number;
  healUsed: boolean;
  /** Endless only: raise max HP by HP_UP (heals the same amount). */
  hpUpPrice?: number;
  hpUpUsed?: boolean;
}

export type Screen = 'map' | 'battle' | 'reward' | 'shop' | 'camp' | 'event' | 'treasure' | 'over' | 'won';

export interface Run {
  v: 1;
  rng: number;
  hp: number;
  max: number;
  gold: number;
  deck: Card[];
  nextId: number;
  relics: string[];
  map: MapNode[];
  /** Node ids visited, in order. */
  path: number[];
  screen: Screen;
  battle?: Battle;
  reward?: Reward;
  shop?: Shop;
  event?: {
    id: string;
    result?: string;
    /** What the choice gave or cost, shown as cards and icon chips under the result. */
    relic?: string;
    cards?: Card[];
    gains?: Gain[];
  };
  treasure?: { relic: string | null; taken: boolean };
  camp?: {
    done: string | null;
    healed?: number;
    card?: Card;
    /** A king is napping here too (data.ts KINGS). */
    king?: KingId;
    /** The cards a king enhanced. */
    cards?: Card[];
  };
  /** Newest first. Older saves hold plain strings. */
  log: (string | LogEntry)[];
  fights: number;
  best: number;
  /** The chapter this map is in. Older saves don't have it (the sewer). */
  chapter?: ChapterId;
  /** Endless mode: after the boss a new, harder map begins, in another chapter picked at random. */
  mode?: 'story' | 'endless';
  /** Endless mode: the chapters it picks from, those beaten in the story when the run began.
   *  Older saves don't have it until Sunpaw.tsx fills it in. */
  pool?: ChapterId[];
  /** Endless mode: how many dungeons have been cleared (0 on the first). */
  depth?: number;
  /** Spice level (difficulty), 0 to MAX_SPICE. Older saves don't have it (0). */
  spice?: number;
  /** Starting backpack id (data.ts BACKPACKS). */
  pack?: string;
  /** Unlockable relics that were unlocked when the run began, so they can appear. */
  extras?: string[];
  /** How many times each poker hand was played this run. */
  hands?: Partial<Record<HandName, number>>;
  /** Goals completed during this run, shown on the end screen. */
  goals?: string[];
  /** Event ids already met this run, so they don't repeat until all have been seen. */
  seenEvents?: string[];
  /** Nap spot kings already met this run, endless included: each turns up once. */
  seenKings?: KingId[];
}

export const FLOORS = 12;
export const COLS = 4;
export const START_HP = 70;
export const HAND_SIZE = 8;

/* ---------- random ---------- */

function rand(run: Run): number {
  // mulberry32
  let t = (run.rng = (run.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const randInt = (run: Run, n: number) => Math.floor(rand(run) * n);
const pick = <T,>(run: Run, a: T[]): T => a[randInt(run, a.length)];
function shuffle<T>(run: Run, a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(run, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ---------- run setup ---------- */

export const has = (run: Run, relic: string) => run.relics.includes(relic);

export const spiceOf = (run: Run) => run.spice ?? 0;
/** True when the run's spice level includes level n's rule. */
const spicy = (run: Run, n: number) => spiceOf(run) >= n;

/** Relics that can turn up in this run: unlockable ones only once unlocked. */
const inPool = (run: Run, r: RelicDef) => !r.gift && (!r.unlock || (run.extras ?? []).includes(r.id));

export interface RunOptions {
  spice?: number;
  pack?: string;
  /** Unlocked relic ids (from the profile). */
  extras?: string[];
  /** Story mode: the chapter to play. Endless picks its own. */
  chapter?: ChapterId;
  /** Endless mode: the chapters it may pick (meta.ts chaptersBeaten). */
  pool?: ChapterId[];
}

export const isEndless = (run: Run) => run.mode === 'endless';
export const chapterOf = (run: Run) => chapterById(run.chapter ?? 'sewer');
/** Whether an enemy lives in the run's chapter. */
const livesHere = (run: Run, e: { chapter?: ChapterId }) => (e.chapter ?? 'sewer') === chapterOf(run).id;
export const depthOf = (run: Run) => run.depth ?? 0;
/** Floors gone down across every dungeon of an endless run (the floor in story mode). */
export const totalFloor = (run: Run) => depthOf(run) * FLOORS + floorOf(run);

export function newRun(seed = Date.now(), mode: 'story' | 'endless' = 'story', opts: RunOptions = {}): Run {
  const spice = Math.max(0, Math.min(MAX_SPICE, opts.spice ?? 0));
  const pack = opts.pack ?? 'classic';
  const hp = START_HP - (spice >= 4 ? 10 : 0) - (pack === 'tidy' ? 10 : pack === 'trunk' ? 15 : 0);
  const run: Run = {
    v: 1,
    rng: seed | 0,
    hp,
    max: hp,
    gold: { picnic: 20, tidy: 30, shiny: 0, sailor: 20, trunk: 30 }[pack] ?? 60,
    deck: [],
    nextId: 0,
    relics: [],
    map: [],
    path: [],
    screen: 'map',
    log: [],
    fights: 0,
    best: 0,
    mode,
    depth: 0,
    spice,
    pack,
    extras: opts.extras ?? [],
    hands: {},
    goals: [],
  };
  for (const s of ['blade', 'shield', 'herb', 'rune'] as Suit[])
    for (let r = pack === 'tidy' ? 3 : 1; r <= 10; r++) run.deck.push({ id: run.nextId++, s, r, bonus: 0 });
  if (pack === 'picnic') for (const c of shuffle(run, run.deck.slice()).slice(0, 3)) c.mod = pick(run, MOD_LIST);
  if (pack === 'sailor') for (const c of shuffle(run, run.deck.slice()).slice(0, 5)) c.mod = 'moon';
  if (pack === 'trunk') takeRelic(run, pick(run, RELICS.filter((r) => r.rarity === 'rare' && inPool(run, r))).id);
  if (pack === 'classic' || pack === 'picnic' || pack === 'shiny' || pack === 'sailor') takeRelic(run, pick(run, RELICS.filter((r) => r.rarity === 'common' && inPool(run, r))).id);
  if (pack === 'shiny') takeRelic(run, pick(run, RELICS.filter((r) => r.rarity === 'uncommon' && inPool(run, r))).id);
  if (mode === 'endless') run.pool = opts.pool;
  run.chapter = mode === 'endless' ? rollChapter(run) : (opts.chapter ?? 'city');
  run.map = makeMap(run);
  return run;
}

/** Endless: any chapter of its pool, but never the same one twice in a row while there is another. */
function rollChapter(run: Run, last?: ChapterId): ChapterId {
  const pool = run.pool?.length ? run.pool : CHAPTERS.map((c) => c.id);
  const others = pool.filter((id) => id !== last);
  return pick(run, others.length ? others : pool);
}

function makeMap(run: Run): MapNode[] {
  const key = (f: number, c: number) => `${f}:${c}`;
  const nodes = new Map<string, MapNode>();
  const links = new Set<string>();
  const starts = shuffle(run, [0, 1, 2, 3]).slice(0, 3);
  starts.push(randInt(run, COLS));
  for (const start of starts) {
    let c = start;
    for (let f = 1; f < FLOORS; f++) {
      if (!nodes.has(key(f, c))) nodes.set(key(f, c), { id: 0, floor: f, col: c, type: 'fight', next: [] });
      if (f < FLOORS - 1) {
        const nc = Math.max(0, Math.min(COLS - 1, c + randInt(run, 3) - 1));
        links.add(`${key(f, c)}>${key(f + 1, nc)}`);
        c = nc;
      }
    }
  }
  const list = [...nodes.values()].sort((a, b) => a.floor - b.floor || a.col - b.col);
  list.forEach((n, i) => (n.id = i));
  const boss: MapNode = { id: list.length, floor: FLOORS, col: (COLS - 1) / 2, type: 'boss', next: [] };
  for (const l of links) {
    const [a, b] = l.split('>');
    nodes.get(a)!.next.push(nodes.get(b)!.id);
  }
  for (const n of list) {
    if (n.floor === FLOORS - 1) n.next = [boss.id];
    n.next.sort((a, b) => a - b);
    n.type = rollType(run, n.floor);
  }
  // Make sure there is at least one merchant in the middle floors.
  if (!list.some((n) => n.type === 'shop')) {
    const mid = list.filter((n) => n.floor >= 7 && n.floor <= 9);
    pick(run, mid).type = 'shop';
  }
  return [...list, boss];
}

function rollType(run: Run, floor: number): NodeType {
  if (floor === 1) return 'fight';
  if (floor === 6) return 'treasure';
  if (floor === FLOORS - 1) return 'camp';
  const table: [NodeType, number][] = [
    ['fight', 45],
    ['event', 22],
    ['elite', floor >= 4 ? 14 : 0],
    ['camp', floor >= 4 ? 9 : 0],
    ['shop', floor >= 3 ? 9 : 0],
  ];
  let x = rand(run) * table.reduce((a, [, w]) => a + w, 0);
  for (const [t, w] of table) if ((x -= w) < 0) return t;
  return 'fight';
}

export const floorOf = (run: Run) => (run.path.length ? run.map[run.path[run.path.length - 1]].floor : 0);

export function reachable(run: Run): number[] {
  if (!run.path.length) return run.map.filter((n) => n.floor === 1).map((n) => n.id);
  return run.map[run.path[run.path.length - 1]].next;
}

/** One line in the fight log. */
export interface LogEntry {
  kind: 'play' | 'enemy' | 'info' | 'win' | 'lose' | 'pop';
  text: string;
  /** A second line, e.g. how a score was built. */
  sub?: string;
  /** The fight turn it happened on (none outside fights). */
  turn?: number;
  dmg?: number;
  blk?: number;
  heal?: number;
}

export function log(run: Run, text: string, extra: Omit<LogEntry, 'text' | 'kind' | 'turn'> & { kind?: LogEntry['kind'] } = {}) {
  run.log.unshift({ kind: 'info', ...extra, text, turn: run.battle?.turn || undefined });
  run.log.length = Math.min(run.log.length, 40);
}

/* ---------- moving on the map ---------- */

export function enterNode(run: Run, id: number) {
  if (!reachable(run).includes(id)) return;
  run.path.push(id);
  const node = run.map[id];
  run.best = Math.max(run.best, depthOf(run) * FLOORS + node.floor);
  run.reward = run.shop = run.event = run.treasure = run.camp = undefined;
  if (node.type === 'elite' || node.type === 'boss') liftCurse(run);
  switch (node.type) {
    case 'fight': {
      const pool = ENEMIES.filter((e) => livesHere(run, e) && (node.floor <= 3 ? e.tier === 'easy' : e.tier === 'easy' || e.tier === 'normal') && node.floor >= (e.from ?? 0));
      startBattle(run, pick(run, pool).id);
      break;
    }
    case 'elite':
      startBattle(run, pick(run, ENEMIES.filter((e) => livesHere(run, e) && e.tier === 'elite' && !e.event && node.floor >= (e.from ?? 0))).id);
      break;
    case 'boss':
      startBattle(run, chapterOf(run).boss);
      break;
    case 'camp':
      run.camp = { done: null, king: rollKing(run) };
      run.screen = 'camp';
      break;
    case 'shop':
      run.shop = makeShop(run);
      run.screen = 'shop';
      break;
    case 'treasure':
      run.treasure = { relic: randomRelic(run, rand(run) < 0.3 ? 'rare' : 'uncommon'), taken: false };
      run.screen = 'treasure';
      break;
    case 'event': {
      const seen = run.seenEvents ?? [];
      const open = EVENTS.filter((e) => !e.when || e.when(run));
      const fresh = open.filter((e) => !seen.includes(e.id));
      const id = pick(run, fresh.length ? fresh : open).id;
      run.seenEvents = fresh.length ? [...seen, id] : [id];
      run.event = { id };
      run.screen = 'event';
      break;
    }
  }
}

/* ---------- the wraith's curse and the nap spot kings ---------- */

/** Your own cards, without the curse's. */
const own = (run: Run) => run.deck.filter((c) => c.s !== 'wraith');
/** Your own cards that can still take an enhancement. */
export const plainCards = (run: Run) => own(run).filter((c) => !c.mod);
export const isCursed = (run: Run) => run.deck.some((c) => c.s === 'wraith');

function curse(run: Run) {
  const cards: Card[] = [];
  for (let r = 1; r <= 10; r++) cards.push({ id: run.nextId++, s: 'wraith', r, bonus: 0 });
  run.deck.push(...cards);
}

/** Beru finds courage before a big fight: the wraith cards leave the deck. */
function liftCurse(run: Run) {
  if (!isCursed(run)) return;
  run.deck = own(run);
  log(run, 'Beru feels brave: the wraith cards are gone');
}

/** How often a nap spot has a king in it, while there is one left to meet. */
const KING_CHANCE = 0.5;

function rollKing(run: Run): KingId | undefined {
  const seen = run.seenKings ?? [];
  const left = KINGS.filter((k) => !seen.includes(k.id));
  if (!left.length || !plainCards(run).length || rand(run) >= KING_CHANCE) return undefined;
  const id = pick(run, left).id;
  run.seenKings = [...seen, id];
  return id;
}

/** How many cards the king will enhance: 5, or every plain card if there are fewer. */
export const kingCards = (run: Run) => Math.min(KING_CARDS, plainCards(run).length);

/** Spend the nap spot on its king: he enhances the picked cards and gives his relic. */
export function visitKing(run: Run, ids: number[]) {
  const camp = run.camp;
  if (!camp?.king || camp.done) return;
  const king = kingById(camp.king);
  const cards = plainCards(run).filter((c) => ids.includes(c.id));
  if (cards.length !== kingCards(run)) return;
  for (const c of cards) c.mod = king.mod;
  takeRelic(run, king.relic);
  camp.cards = cards.map((c) => ({ ...c }));
  camp.done = 'king';
}

/* ---------- battle ---------- */

export const handSize = (run: Run) => HAND_SIZE + (has(run, 'lantern-oil') ? 1 : 0);
const playsPerTurn = (run: Run) => 2 + (has(run, 'war-drum') ? 1 : 0) + (has(run, 'quick-paws') && run.battle?.turn === 1 ? 1 : 0);
const discsPerTurn = (run: Run) => 2 + (has(run, 'old-map') ? 1 : 0) - (spicy(run, 10) ? 1 : 0);

/** Endless scaling per dungeon cleared: enemy HP ×ENDLESS_HP each time, and +strength (added to every hit). */
export const ENDLESS = { hp: 2.2, str: 10 };

function startBattle(run: Run, enemyId: string) {
  const def = enemyById(enemyId);
  const floor = floorOf(run);
  const d = depthOf(run);
  // Endless: each dungeon cleared makes every enemy tougher and hit harder.
  let scale = (def.tier === 'boss' ? 1 : 1 + 0.1 * (floor - 1)) * ENDLESS.hp ** d;
  let str = (def.tier === 'boss' ? 0 : Math.floor((floor - 1) / 4)) + ENDLESS.str * d;
  // Spice: tougher enemies (see SPICE in data.ts).
  if (spicy(run, 1)) scale *= 1.1;
  if (spicy(run, 3) && def.tier === 'elite') (scale *= 1.2), (str += 2);
  if (spicy(run, 7)) str += 1;
  if (spicy(run, 9) && def.tier === 'boss') scale *= 1.25;
  const hp = Math.round(def.hp * scale);
  run.battle = {
    enemy: { id: def.id, hp, max: hp, blk: 0, str, bleed: has(run, 'bee-friend') ? 5 : 0, step: 0 },
    draw: shuffle(run, run.deck.map((c) => ({ ...c }))),
    disc: [],
    hand: [],
    plays: 0,
    discs: 0,
    blk: has(run, 'tower-plate') ? 12 : 0,
    weak: 0,
    dim: 0,
    turn: 0,
    playedThisTurn: 0,
    playedThisFight: 0,
    elite: def.tier === 'elite' && !def.event,
    wraith: def.event || undefined,
    boss: def.tier === 'boss',
  };
  run.screen = 'battle';
  log(run, `${def.name} blocks the way`);
  startTurn(run, true);
}

/** The most cards you can ever hold. Draws past it are lost. */
export const MAX_HAND = 10;

/** Draws up to n cards; returns how many were lost because the hand was full. */
function drawCards(run: Run, n: number) {
  const b = run.battle!;
  for (let i = 0; i < n; i++) {
    if (b.hand.length >= MAX_HAND) return n - i;
    if (!b.draw.length) {
      if (!b.disc.length) return;
      b.draw = shuffle(run, b.disc);
      b.disc = [];
    }
    b.hand.push(b.draw.pop()!);
  }
  return 0;
}

function refill(run: Run) {
  const b = run.battle!;
  const target = handSize(run) - b.dim;
  if (b.hand.length < target) drawCards(run, target - b.hand.length);
  b.dimmed = Math.min(b.dim, Math.max(0, handSize(run) - b.hand.length));
}

function startTurn(run: Run, first = false, fx: Fx[] = []) {
  const b = run.battle!;
  b.turn++;
  if (!first) b.blk = has(run, 'iron-will') ? Math.floor(b.blk / 2) : 0;
  if (has(run, 'acorn-cap')) (b.blk += 5), fx.push({ target: 'player', text: '+5 block', kind: 'blk' });
  b.plays = playsPerTurn(run);
  b.discs = discsPerTurn(run);
  b.playedThisTurn = 0;
  refill(run);
  b.dim = 0;
  if (has(run, 'slingshot')) log(run, 'Pebble Slingshot', { kind: 'play', dmg: hitEnemy(run, 12, fx) });
}

/** How much of a Shield share becomes block. */
export const SHIELD_RATE = 0.5;
/** Quill Crown: bleed per scoring Thorn card, as a part of the hand's Blade damage. */
const QUILL_RATE = 0.05;
/** Heart cards: max HP each time one scores, and how many times it can. */
const HEART_HP = 2;
const HEART_USES = 2;
/** Scale Mail: how much weaker enemy hits get per Iron card held, and at most, in percent. */
const SCALE_PCT = 5;
const SCALE_MAX = 25;

export interface Score {
  name: HandName;
  scoring: number[];
  base: number;
  mult: number;
  times: number;
  total: number;
  dmg: number;
  /** The part of the score Shields took (half of it becomes block). */
  shieldShare: number;
  block: number;
  heal: number;
  gold: number;
  bleed: number;
  draw: number;
  /** Max HP from Heart cards. */
  maxHp: number;
  /** How many scoring cards there were, and how many were Shields and Herbs. */
  cards: number;
  shields: number;
  /** Part of dmg from Rune cards, which ignores enemy block. */
  pierce: number;
  runes: number;
  herbs: number;
  /** Wraith cards among them, and the part of the score they waste. */
  wraiths: number;
  wasted: number;
  baseParts: Part[];
  multParts: Part[];
  timesParts: Part[];
}

/** One piece of a score: a number and where it came from ('' for a card's rank). */
export interface Part {
  v: number;
  label: string;
}

export function evaluate(cards: Card[]): { name: HandName; scoring: Card[] } | null {
  if (!cards.length) return null;
  const byRank = new Map<number, Card[]>();
  for (const c of cards) byRank.set(c.r, [...(byRank.get(c.r) ?? []), c]);
  const groups = [...byRank.values()].sort((a, b) => b.length - a.length || b[0].r - a[0].r);
  const five = cards.length === 5;
  const flush = five && (['blade', 'shield', 'herb', 'rune', 'wraith'] as Suit[]).some((s) => cards.every((c) => c.s === s || c.mod === 'wild'));
  const rs = cards.map((c) => c.r).sort((a, b) => a - b);
  const straight = five && groups.length === 5 && rs[4] - rs[0] === 4;
  const [g0, g1] = groups;
  if (straight && flush) return { name: 'Straight flush', scoring: cards };
  if (g0.length === 4) return { name: 'Four of a kind', scoring: g0 };
  if (g0.length === 3 && g1?.length === 2) return { name: 'Full house', scoring: cards };
  if (flush) return { name: 'Flush', scoring: cards };
  if (straight) return { name: 'Straight', scoring: cards };
  if (g0.length === 3) return { name: 'Three of a kind', scoring: g0 };
  if (g0.length === 2 && g1?.length === 2) return { name: 'Two pair', scoring: [...g0, ...g1] };
  if (g0.length === 2) return { name: 'Pair', scoring: g0 };
  return { name: 'High card', scoring: [cards.reduce((a, c) => (c.r > a.r ? c : a))] };
}

/** Works out what playing these cards would do, without changing anything. */
export function scoreHand(run: Run, cards: Card[]): Score | null {
  const ev = evaluate(cards);
  if (!ev) return null;
  const b = run.battle;
  const [, hb, hm] = HANDS.find((h) => h[0] === ev.name)!;
  // Each part is kept so the screen can show how the score was built.
  const baseParts: Part[] = [{ v: hb, label: ev.name }];
  const multParts: Part[] = [{ v: hm, label: ev.name }];
  const timesParts: Part[] = [];
  let heal = 0;
  let gold = 0;
  let bleed = 0;
  let draw = 0;
  let blades = 0;
  let thorns = 0;
  let maxHp = 0;
  const add = (list: Part[], v: number, label: string) => {
    const same = list.find((x) => x.label === label && label !== '');
    if (same) same.v += v;
    else list.push({ v, label });
  };
  for (const c of ev.scoring) {
    // The curse's cards only help to make the hand.
    if (c.s === 'wraith') continue;
    if (c.mod === 'heart') maxHp += HEART_HP;
    const reps = c.mod === 'echo' ? 2 : 1;
    for (let i = 0; i < reps; i++) {
      baseParts.push({ v: c.r, label: '' });
      if (c.bonus) add(baseParts, c.bonus, 'Sharpened');
      if (c.s === 'blade' && has(run, 'ember-charm')) add(baseParts, 3, 'Sunny Sill');
      if (c.s === 'rune' && has(run, 'night-light')) add(baseParts, 4, 'Night Light');
      if (c.s === 'shield' && has(run, 'tin-lid')) add(baseParts, 3, 'Tin Can Lid');
      if (c.s === 'blade') blades++;
      if (c.s === 'herb') heal += has(run, 'herb-pouch') ? 4 : 2;
      if (c.mod === 'ember') add(baseParts, 6, 'Ember');
      if (c.mod === 'glass') timesParts.push({ v: 2, label: 'Bubble' });
      if (c.mod === 'gilded') gold += 3;
      if (c.mod === 'thorn') thorns++, (bleed += has(run, 'bee-friend') ? 5 : 3);
      if (c.mod === 'moon') draw += 1;
    }
  }
  const runes = ev.scoring.filter((c) => c.s === 'rune').length;
  if (blades) multParts.push({ v: blades * (has(run, 'rune-lens') ? 2 : 1), label: blades > 1 ? `${blades} Blades` : 'Blade' });
  const n = ev.name;
  if (has(run, 'whetstone') && (n === 'Pair' || n === 'Two pair' || n === 'Full house')) multParts.push({ v: 2, label: 'Scratching Post' });
  if (has(run, 'twin-fangs') && n === 'Two pair') multParts.push({ v: 4, label: 'Twin Mice' });
  if (has(run, 'triple-crown') && (n === 'Three of a kind' || n === 'Four of a kind')) multParts.push({ v: 3, label: 'Yarn Crown' });
  if (has(run, 'straight-arrow') && (n === 'Straight' || n === 'Straight flush')) baseParts.push({ v: 12, label: 'Shooting Star' });
  if (has(run, 'rubber-duck') && (n === 'Pair' || n === 'Three of a kind')) baseParts.push({ v: 8, label: 'Rubber Duck' });
  if (runes && has(run, 'paper-boat')) multParts.push({ v: runes, label: 'Paper Boat' });
  const suits = new Set(ev.scoring.filter((c) => c.s !== 'wraith').map((c) => c.s)).size;
  if (has(run, 'patchwork')) multParts.push({ v: suits, label: 'Patchwork Quilt' });
  if (b && has(run, 'bone-dice') && b.playedThisTurn === 0) multParts.push({ v: 3, label: 'Morning Stretch' });
  if (b && has(run, 'captain-hat') && b.playedThisTurn > 0) multParts.push({ v: 3, label: 'Captain’s Hat' });
  if (has(run, 'honeycomb') && ev.scoring.length === 5) multParts.push({ v: 2, label: 'Honeycomb' });
  const piggy = has(run, 'piggy-bank') ? Math.min(5, Math.floor(run.gold / 50)) : 0;
  if (piggy) multParts.push({ v: piggy, label: 'Piggy Bank' });
  if (has(run, 'colour-banner') && (n === 'Flush' || n === 'Straight flush')) timesParts.push({ v: 1.5, label: 'Rainbow Ribbon' });
  if (has(run, 'glow-moss') && n === 'High card') timesParts.push({ v: 3, label: 'Firefly Jar' });
  if (has(run, 'clover') && n === 'Four of a kind') timesParts.push({ v: 2, label: 'Four-leaf Clover' });
  if (b && has(run, 'hunter-mark') && b.playedThisFight === 0) timesParts.push({ v: 2, label: 'Pounce' });
  if (b && has(run, 'last-cookie') && b.plays === 1) timesParts.push({ v: 1.5, label: 'Last Cookie' });
  if (b && b.weak > 0) timesParts.push({ v: 0.75, label: 'Weak' });
  const base = baseParts.reduce((t, x) => t + x.v, 0);
  const mult = multParts.reduce((t, x) => t + x.v, 0);
  const times = timesParts.reduce((t, x) => t * x.v, 1);
  const total = Math.floor(base * mult * times);
  const shields = ev.scoring.filter((c) => c.s === 'shield').length;
  // Shields turn half of their share into block (less while frail); that share deals no damage.
  const shieldShare = Math.round((total * shields) / ev.scoring.length);
  const block = Math.round(shieldShare * SHIELD_RATE * (b && (b.frail ?? 0) > 0 ? 0.75 : 1));
  // Rune shares are spells: that part of the damage ignores enemy block.
  const pierce = Math.round((total * runes) / ev.scoring.length);
  const wraiths = ev.scoring.filter((c) => c.s === 'wraith').length;
  // All Shields and Wraiths: the wraiths take what the Shields leave, so rounding never adds damage.
  const wasted = Math.min(total - shieldShare - pierce, Math.round((total * wraiths) / ev.scoring.length));
  // Quill Crown: Thorn cards add a slice of the Blades' share (not the Runes').
  if (thorns && has(run, 'quill-crown')) {
    const bladeShare = (total * ev.scoring.filter((c) => c.s === 'blade').length) / ev.scoring.length;
    bleed += Math.round(thorns * QUILL_RATE * bladeShare);
  }
  return { name: n, wraiths, wasted, maxHp, pierce, runes, scoring: ev.scoring.map((c) => c.id), base, mult, times, total, dmg: total - shieldShare - wasted, shieldShare, block, heal, gold, bleed, draw, cards: ev.scoring.length, shields, herbs: ev.scoring.filter((c) => c.s === 'herb').length, baseParts, multParts, timesParts };
}

export interface Fx {
  target: 'player' | 'enemy';
  text: string;
  kind: 'dmg' | 'blk' | 'heal' | 'info' | 'shatter';
  /** The card a 'shatter' effect breaks. */
  card?: Card;
}

/** `pierce` is extra damage that skips block (Rune shares). */
function hitEnemy(run: Run, amount: number, fx: Fx[], pierce = 0) {
  const e = run.battle!.enemy;
  const absorbed = Math.min(e.blk, amount);
  e.blk -= absorbed;
  const d = amount - absorbed + pierce;
  e.hp = Math.max(0, e.hp - d);
  if (d) fx.push({ target: 'enemy', text: `-${d}`, kind: 'dmg' });
  else if (absorbed) fx.push({ target: 'enemy', text: 'blocked', kind: 'info' });
  return d;
}

export function playHand(run: Run, ids: number[]): Fx[] {
  const b = run.battle!;
  const fx: Fx[] = [];
  if (!b.plays || !ids.length || ids.length > 5) return fx;
  const cards = b.hand.filter((c) => ids.includes(c.id));
  const sc = scoreHand(run, cards)!;
  b.plays--;
  b.playedThisTurn++;
  b.playedThisFight++;
  run.hands = { ...run.hands, [sc.name]: (run.hands?.[sc.name] ?? 0) + 1 };
  const dealt = hitEnemy(run, sc.dmg - sc.pierce, fx, sc.pierce);
  if (sc.block) (b.blk += sc.block), fx.push({ target: 'player', text: `+${sc.block} block`, kind: 'blk' });
  let healed = 0;
  if (sc.heal) {
    healed = Math.min(run.max - run.hp, sc.heal);
    run.hp += healed;
    if (healed) fx.push({ target: 'player', text: `+${healed}`, kind: 'heal' });
  }
  if (sc.maxHp) {
    run.max += sc.maxHp;
    run.hp += sc.maxHp;
    fx.push({ target: 'player', text: `+${sc.maxHp} max HP`, kind: 'heal' });
    // The hand holds copies of the deck's cards, so wear off both.
    const worn = new Set(cards.filter((c) => c.mod === 'heart' && sc.scoring.includes(c.id)).map((c) => c.id));
    for (const c of [...cards, ...run.deck]) {
      if (!worn.has(c.id)) continue;
      c.uses = (c.uses ?? 1) - 1;
      if (c.uses <= 0) (c.mod = undefined), (c.uses = undefined);
    }
  }
  run.gold += sc.gold;
  b.enemy.bleed += sc.bleed;
  log(run, sc.name, { kind: 'play', sub: `${sc.base} × ${fmtMult(sc)} = ${sc.total}`, dmg: dealt, blk: sc.block || undefined, heal: healed || undefined });
  b.hand = b.hand.filter((c) => !ids.includes(c.id));
  for (const c of cards) {
    if (c.mod === 'glass' && sc.scoring.includes(c.id) && !has(run, 'bubble-wand') && rand(run) < 0.25) {
      run.deck = run.deck.filter((d) => d.id !== c.id);
      log(run, `Your Bubble ${c.r} popped`, { kind: 'pop' });
      fx.push({ target: 'player', text: `Bubble ${c.r} popped`, kind: 'shatter', card: { ...c } });
    } else b.disc.push(c);
  }
  refill(run);
  if (sc.draw) {
    const lost = drawCards(run, sc.draw);
    if (lost) {
      log(run, `Hand full: ${lost} Moon draw${lost > 1 ? 's' : ''} lost`);
      fx.push({ target: 'player', text: 'hand full', kind: 'info' });
    }
  }
  if (b.enemy.hp <= 0) winBattle(run);
  else if (b.enemy.spikes) {
    const taken = hitPlayer(run, b.enemy.spikes);
    fx.push({ target: 'player', text: taken ? `-${taken}` : 'blocked', kind: taken ? 'dmg' : 'info' });
    log(run, 'Spikes prick your paws', { kind: 'enemy', dmg: taken });
    if (run.hp <= 0) lose(run);
  }
  return fx;
}

/** Damage to you that your block soaks first. Returns what got through. */
function hitPlayer(run: Run, amount: number) {
  const b = run.battle!;
  const absorbed = Math.min(b.blk, amount);
  b.blk -= absorbed;
  const d = amount - absorbed;
  run.hp = Math.max(0, run.hp - d);
  return d;
}

function lose(run: Run) {
  run.screen = 'over';
  log(run, 'Time for a long nap', { kind: 'lose' });
}

export const fmtMult = (s: Score) => (s.times === 1 ? `${s.mult}` : `${s.mult} × ${+s.times.toFixed(2)}`);

export function discard(run: Run, ids: number[]) {
  const b = run.battle!;
  if (!b.discs || !ids.length || ids.length > 5) return;
  b.discs--;
  const out = b.hand.filter((c) => ids.includes(c.id));
  b.hand = b.hand.filter((c) => !ids.includes(c.id));
  b.disc.push(...out);
  log(run, `Discarded ${out.length} card${out.length > 1 ? 's' : ''}`);
  refill(run);
}

/** Damage per hit of a move, after strength. */
export const atkOf = (m: Intent, str: number) => (m.atk ?? 0) + str;

export const intentOf = (run: Run): Intent => {
  const e = run.battle!.enemy;
  const def = enemyById(e.id);
  return def.moves[e.step % def.moves.length];
};

/** Scale Mail: how much weaker the enemy's hits would be if you ended the turn now, in percent. */
export function scaleCut(run: Run) {
  if (!run.battle || !has(run, 'scale-mail')) return 0;
  return Math.min(SCALE_MAX, run.battle.hand.filter((c) => c.mod === 'iron').length * SCALE_PCT);
}

/** The steps of an enemy's turn, in the order they can happen. */
export type Beat = 'ready' | 'bleed' | 'hug' | 'move' | 'hit' | 'pierce' | 'leech';

/**
 * End your turn: the enemy acts and your next turn starts. `beat` is called after each
 * step, with every effect so far, so the screen can copy the run and show the turn piece by piece.
 */
export function endTurn(run: Run, beat: (kind: Beat, fx: Fx[]) => void = () => {}): Fx[] {
  const b = run.battle!;
  const fx: Fx[] = [];
  if (run.screen !== 'battle') return fx;
  const iron = b.hand.filter((c) => c.mod === 'iron').length * 5;
  const cut = scaleCut(run);
  if (iron) (b.blk += iron), fx.push({ target: 'player', text: `+${iron} block`, kind: 'blk' });
  if (has(run, 'hearth-stone') && run.hp < run.max) {
    const h = Math.min(3, run.max - run.hp);
    run.hp += h;
    fx.push({ target: 'player', text: `+${h}`, kind: 'heal' });
  }
  if (fx.length) beat('ready', fx);
  if (b.weak > 0) b.weak--;
  if ((b.frail ?? 0) > 0) b.frail!--;
  const e = b.enemy;
  const def = enemyById(e.id);
  // Enemy turn: bleed first, then its move.
  e.blk = 0;
  if (e.bleed) {
    log(run, `${def.name} bleeds`, { kind: 'enemy', dmg: hitEnemy(run, e.bleed, fx) });
    e.bleed--;
    beat('bleed', fx);
    if (e.hp <= 0) {
      winBattle(run);
      return fx;
    }
  }
  const hug = has(run, 'bear-hug') ? Math.floor(b.blk / 2) : 0;
  if (hug) {
    log(run, 'Bear Hug', { kind: 'play', dmg: hitEnemy(run, hug, fx) });
    beat('hug', fx);
    if (e.hp <= 0) {
      winBattle(run);
      return fx;
    }
  }
  const raw = intentOf(run);
  // Earmuffs: enemy debuffs last a turn less.
  const muff = (n?: number) => (n && has(run, 'earmuffs') ? n - 1 : n);
  const m: Intent = { ...raw, weak: muff(raw.weak), frail: muff(raw.frail), dim: muff(raw.dim) };
  const hpBefore = e.hp;
  const note = (target: Fx['target'], text: string, kind: Fx['kind'] = 'info') => fx.push({ target, text, kind });
  if (m.str) (e.str += m.str), note('enemy', `+${m.str} strength`);
  if (m.blk) (e.blk += m.blk), note('enemy', `+${m.blk} block`, 'blk');
  if (m.heal) e.hp = Math.min(e.max, e.hp + m.heal);
  if (e.hp > hpBefore) note('enemy', `+${e.hp - hpBefore}`, 'heal');
  if (m.weak) (b.weak += m.weak), note('player', 'weak');
  if (m.dim) (b.dim += m.dim), note('player', 'dim');
  if (m.frail) (b.frail = (b.frail ?? 0) + m.frail), note('player', 'frail');
  const stolen = m.steal ? Math.min(run.gold, m.steal) : 0;
  if (stolen) {
    run.gold -= stolen;
    e.stolen = (e.stolen ?? 0) + stolen;
    fx.push({ target: 'player', text: `-${stolen} gold`, kind: 'info' });
  }
  if (m.spikes) (e.spikes = (e.spikes ?? 0) + m.spikes), note('enemy', `+${m.spikes} spikes`);
  // Shred wipes the block that is left after the first hit, so later hits land in full.
  let shredded = 0;
  const shred = () => {
    shredded = b.blk;
    b.blk = 0;
  };
  if (m.shred && !m.atk) shred();
  if (m.str || m.blk || m.heal || m.weak || m.dim || m.frail || m.steal || m.spikes || m.shred) beat('move', fx);
  if (m.atk || m.pierce) {
    const per = m.atk ? Math.ceil((atkOf(m, e.str - (m.str ?? 0)) * (100 - cut)) / 100) : 0;
    const hits = m.atk ? (m.hits ?? 1) : 0;
    let taken = 0;
    for (let i = 0; i < hits; i++) {
      const absorbed = Math.min(b.blk, per);
      b.blk -= absorbed;
      const d = per - absorbed;
      run.hp = Math.max(0, run.hp - d);
      taken += d;
      note('player', d ? `-${d}` : 'blocked', d ? 'dmg' : 'info');
      if (d && has(run, 'thorn-bracer')) hitEnemy(run, 4, fx);
      if (m.shred && i === 0) shred();
      beat('hit', fx);
    }
    if (m.pierce) {
      run.hp = Math.max(0, run.hp - m.pierce);
      taken += m.pierce;
      note('player', `-${m.pierce}`, 'dmg');
      if (has(run, 'thorn-bracer')) hitEnemy(run, 4, fx);
      beat('pierce', fx);
    }
    const leeched = m.leech ? Math.min(taken, e.max - e.hp) : 0;
    if (leeched) {
      e.hp += leeched;
      fx.push({ target: 'enemy', text: `+${leeched}`, kind: 'heal' });
      beat('leech', fx);
    }
    const total = per * hits + (m.pierce ?? 0);
    const bits = [per ? `${per}${hits > 1 ? ` × ${hits}` : ''}` : '', m.pierce ? `pierce ${m.pierce}` : '', shredded ? `shreds your last ${shredded} block` : '', cut && per ? `${cut}% off from Scale Mail` : ''].filter(Boolean);
    log(run, `${def.name} attacks`, { kind: 'enemy', sub: `${bits.join(', ')}${taken === total ? '' : taken ? `, ${total - taken} blocked` : ', all blocked'}${leeched ? `, heals ${leeched}` : ''}`, dmg: taken });
  }
  const other: string[] = [];
  if (m.blk) other.push(`+${m.blk} block`);
  if (m.str) other.push(`+${m.str} strength`);
  if (m.heal && e.hp > hpBefore) other.push(`heals ${e.hp - hpBefore}`);
  if (m.weak) other.push(`makes you weak for ${m.weak}`);
  if (m.dim) other.push('dims your sight');
  if (m.frail) other.push(`makes you frail for ${m.frail}`);
  if (m.shred && !m.atk && !m.pierce) other.push(shredded ? `shreds your ${shredded} block` : 'shreds your block');
  if (stolen) other.push(`steals ${stolen} gold`);
  if (m.spikes) other.push(`grows ${m.spikes} spikes`);
  if (other.length) log(run, def.name, { kind: 'enemy', sub: other.join(', ') });
  e.step++;
  if (run.hp <= 0) {
    lose(run);
    return fx;
  }
  if (e.hp <= 0) {
    winBattle(run);
    return fx;
  }
  startTurn(run, false, fx);
  if (e.hp <= 0) winBattle(run);
  return fx;
}

/** Max HP for beating the Lonely Wraith. */
const WRAITH_HP = 5;

function winBattle(run: Run) {
  const b = run.battle!;
  const def = enemyById(b.enemy.id);
  run.fights++;
  log(run, `${def.name} is defeated`, { kind: 'win' });
  if (b.boss && !isEndless(run)) {
    run.screen = 'won';
    return;
  }
  if (has(run, 'honey-jar') && run.hp < run.max) {
    const h = Math.min(5, run.max - run.hp);
    run.hp += h;
    log(run, `Honey Jar heals ${h}`, { heal: h });
  }
  const back = b.enemy.stolen ?? 0;
  if (back) log(run, `You get your ${back} gold back`);
  const gold = Math.round(((b.boss ? 90 : b.elite || b.wraith ? 40 : 18) + randInt(run, 10)) * (1 + 0.25 * depthOf(run)) * (spicy(run, 2) ? 0.75 : 1)) + (has(run, 'lucky-coin') ? 8 : 0) + back;
  run.gold += gold;
  if (b.wraith) {
    run.max += WRAITH_HP;
    run.hp += WRAITH_HP;
    run.reward = { gold, maxHp: WRAITH_HP, cards: [], cardTaken: true, relic: null, relicTaken: false };
    run.screen = 'reward';
    return;
  }
  run.reward = {
    gold,
    cards: (spicy(run, 8) ? [0, 1] : [0, 1, 2]).map(() => randomCard(run, b.boss || b.elite ? 0.8 : 0.45)),
    cardTaken: false,
    relic: b.boss ? randomRelic(run, 'rare') : b.elite ? randomRelic(run, rand(run) < 0.25 ? 'rare' : 'uncommon') : null,
    relicTaken: false,
    nextDepth: b.boss || undefined,
  };
  run.screen = 'reward';
}

/* ---------- rewards, shop, camp ---------- */

const MOD_LIST: Mod[] = ['ember', 'glass', 'echo', 'gilded', 'iron', 'thorn', 'moon', 'wild'];

function randomCard(run: Run, modChance: number): Card {
  const s = pick(run, ['blade', 'shield', 'herb', 'rune'] as Suit[]);
  const card: Card = { id: run.nextId++, s, r: 1 + randInt(run, 10), bonus: 0 };
  if (rand(run) < modChance) card.mod = pick(run, MOD_LIST);
  return card;
}

function randomRelic(run: Run, rarity: Rarity): string | null {
  let pool = RELICS.filter((r) => r.rarity === rarity && !has(run, r.id) && inPool(run, r));
  if (!pool.length) pool = RELICS.filter((r) => !has(run, r.id) && inPool(run, r));
  return pool.length ? pick(run, pool).id : null;
}

export function addCard(run: Run, card: Card) {
  run.deck.push({ ...card });
}

export function takeRewardCard(run: Run, i: number) {
  const r = run.reward;
  if (!r || r.cardTaken) return;
  addCard(run, r.cards[i]);
  r.cardTaken = true;
}

export function takeRelic(run: Run, id: string) {
  if (has(run, id)) return;
  run.relics.push(id);
  if (id === 'cozy-scarf') (run.max += 10), (run.hp += 10);
}

const price = (run: Run, p: number) => Math.round(p * (has(run, 'merchant-seal') ? 0.75 : 1) * (spicy(run, 6) ? 1.2 : 1));

function makeShop(run: Run): Shop {
  const items: ShopItem[] = [];
  for (let i = 0; i < 3; i++) {
    const card = randomCard(run, 0.85);
    items.push({ kind: 'card', card, price: price(run, (card.mod ? 55 : 35) + randInt(run, 15)), sold: false });
  }
  const rarities: Rarity[] = ['common', 'uncommon', rand(run) < 0.4 ? 'rare' : 'uncommon'];
  for (const rr of rarities) {
    const relic = randomRelic(run, rr);
    if (relic && !items.some((it) => it.relic === relic)) {
      const base = { common: 110, uncommon: 150, rare: 210 }[RELICS.find((x) => x.id === relic)!.rarity];
      items.push({ kind: 'relic', relic, price: price(run, base + randInt(run, 20)), sold: false });
    }
  }
  const shop: Shop = { items, removePrice: price(run, 60), removeUsed: false, healPrice: price(run, 40), healUsed: false };
  if (isEndless(run)) shop.hpUpPrice = price(run, 75 + 25 * depthOf(run));
  return shop;
}

export function buy(run: Run, i: number) {
  const it = run.shop?.items[i];
  if (!it || it.sold || run.gold < it.price) return;
  run.gold -= it.price;
  it.sold = true;
  if (it.card) addCard(run, it.card);
  if (it.relic) takeRelic(run, it.relic);
}

export function removeCard(run: Run, id: number) {
  run.deck = run.deck.filter((c) => c.id !== id);
}

export function shopRemove(run: Run, id: number) {
  const s = run.shop!;
  if (s.removeUsed || run.gold < s.removePrice) return;
  run.gold -= s.removePrice;
  s.removeUsed = true;
  removeCard(run, id);
}

export function shopHeal(run: Run) {
  const s = run.shop!;
  if (s.healUsed || run.gold < s.healPrice) return;
  run.gold -= s.healPrice;
  s.healUsed = true;
  run.hp = Math.min(run.max, run.hp + 20);
}

export const HP_UP = 10;

export function shopHpUp(run: Run) {
  const s = run.shop!;
  if (!s.hpUpPrice || s.hpUpUsed || run.gold < s.hpUpPrice) return;
  run.gold -= s.hpUpPrice;
  s.hpUpUsed = true;
  run.max += HP_UP;
  run.hp += HP_UP;
}

export const restAmount = (run: Run) => Math.round(run.max * (spicy(run, 5) ? 0.2 : 0.3));

export function rest(run: Run) {
  if (!run.camp || run.camp.done) return;
  const before = run.hp;
  run.hp = Math.min(run.max, run.hp + restAmount(run));
  run.camp.healed = run.hp - before;
  run.camp.done = 'rest';
}

export function sharpen(run: Run, id: number) {
  if (!run.camp || run.camp.done) return;
  const c = run.deck.find((d) => d.id === id);
  if (c) c.bonus += 4;
  if (c) run.camp.card = { ...c };
  run.camp.done = 'sharpen';
}

export function backToMap(run: Run) {
  run.battle = undefined;
  if (run.reward?.nextDepth) {
    // Endless: another chapter, one level harder. Catch your breath first.
    run.depth = depthOf(run) + 1;
    run.chapter = rollChapter(run, chapterOf(run).id);
    run.map = makeMap(run);
    run.path = [];
    run.hp = Math.min(run.max, run.hp + Math.round(run.max * 0.3));
    run.reward = undefined;
    log(run, `Depth ${run.depth + 1}: ${chapterOf(run).name}. Everyone here is tougher.`);
  }
  run.screen = 'map';
}

/* ---------- shrine events ---------- */

export interface EventDef {
  id: string;
  name: string;
  text: string;
  /** Sprite of whoever is here, shown in the room. */
  guest?: string;
  /** Only turns up while this holds. */
  when?: (run: Run) => boolean;
  options: { label: string; can?: (run: Run) => boolean; run: (run: Run) => string }[];
}

/** Record what an event did, for the result screen. */
function note(r: Run, extra: { cards?: Card[]; gains?: Gain[] }) {
  if (!r.event) return;
  if (extra.cards) r.event.cards = extra.cards.map((c) => ({ ...c }));
  if (extra.gains) r.event.gains = extra.gains.filter((g) => g.v !== 0);
}
function heal(r: Run, n: number) {
  const before = r.hp;
  r.hp = Math.min(r.max, r.hp + n);
  return r.hp - before;
}

export const EVENTS: EventDef[] = [
  {
    id: 'well',
    name: 'Wishing Well',
    text: 'Coins glint at the bottom of an old well. A frog inside says it grants wishes.',
    options: [
      {
        label: 'Throw in 30 gold',
        can: (r) => r.gold >= 30,
        run: (r) => {
          r.gold -= 30;
          note(r, { gains: [{ kind: 'gold', v: -30 }] });
          const id = randomRelic(r, rand(r) < 0.5 ? 'common' : 'uncommon');
          if (!id) return 'The frog just croaks.';
          takeRelic(r, id);
          if (r.event) r.event.relic = id;
          return 'The frog hands you a relic:';
        },
      },
      { label: 'Walk on', run: () => 'You leave the well behind.' },
    ],
  },
  {
    id: 'altar',
    name: 'Scratchy Post',
    text: 'An old wooden post, perfect for sharpening claws. It is a bit splintery.',
    options: [
      {
        label: 'Scratch hard: lose 8 HP, sharpen 2 random cards (+4 each)',
        can: (r) => r.hp > 8,
        run: (r) => {
          r.hp -= 8;
          const picked = shuffle(r, own(r)).slice(0, 2);
          picked.forEach((c) => (c.bonus += 4));
          note(r, { cards: picked, gains: [{ kind: 'hp', v: -8 }] });
          return 'Ouch, splinters. Two cards are sharper (+4 each):';
        },
      },
      { label: 'Leave it', run: () => 'Your paws stay tidy.' },
    ],
  },
  {
    id: 'healer',
    name: 'Kind Bunny',
    text: 'A bunny nurse offers a bandage, or a coin purse she found on the way.',
    options: [
      {
        label: 'Accept healing (+20 HP)',
        run: (r) => {
          note(r, { gains: [{ kind: 'hp', v: heal(r, 20) }] });
          return 'You feel much better.';
        },
      },
      {
        label: 'Take the purse (+35 gold)',
        run: (r) => {
          r.gold += 35;
          note(r, { gains: [{ kind: 'gold', v: 35 }] });
          return 'The purse is heavier than it looks.';
        },
      },
    ],
  },
  {
    id: 'gambler',
    name: 'Card Shark',
    text: 'A tiny fish in a bowl shuffles a deck. “Double or nothing, little bear?”',
    options: [
      {
        label: 'Play (50%: +70 gold, or lose 10 HP)',
        can: (r) => r.hp > 10,
        run: (r) => {
          if (rand(r) < 0.5) {
            r.gold += 70;
            note(r, { gains: [{ kind: 'gold', v: 70 }] });
            return 'You win. The fish blows a sulky bubble.';
          }
          r.hp -= 10;
          note(r, { gains: [{ kind: 'hp', v: -10 }] });
          return 'You lose, and bonk your nose on the bowl.';
        },
      },
      { label: 'Decline', run: () => 'The fish swims off in a huff.' },
    ],
  },
  {
    id: 'forge',
    name: 'Owl’s Workshop',
    text: 'A sleepy owl tinkers by a warm stove. She could add a little magic to one card.',
    options: [
      {
        label: 'Give a random card a random mod',
        run: (r) => {
          const plain = plainCards(r);
          if (!plain.length) return 'Every card already carries a mark.';
          const c = pick(r, plain);
          c.mod = pick(r, MOD_LIST);
          note(r, { cards: [c] });
          return 'The owl hoots. One of your cards takes the mark:';
        },
      },
      {
        label: 'Nap by her stove (+12 HP)',
        run: (r) => {
          note(r, { gains: [{ kind: 'hp', v: heal(r, 12) }] });
          return 'Warm and toasty.';
        },
      },
    ],
  },
  {
    id: 'bones',
    name: 'Lost and Found',
    text: 'A heap of things somebody lost. Something good might be inside, and something grumpy too.',
    options: [
      {
        label: 'Dig in (+1 card, lose 5 HP)',
        can: (r) => r.hp > 5,
        run: (r) => {
          r.hp -= 5;
          const c = randomCard(r, 1);
          addCard(r, c);
          note(r, { cards: [c], gains: [{ kind: 'hp', v: -5 }] });
          return 'A cross crab pinches you, but you find a card:';
        },
      },
      { label: 'Leave it', run: () => 'You flick your tail and move on.' },
    ],
  },
  {
    id: 'mushrooms',
    name: 'Glowing Mushrooms',
    text: 'Little blue mushrooms glow in a damp corner. They smell like toast.',
    options: [
      {
        label: 'Eat one (60%: +6 max HP, or lose 8 HP)',
        can: (r) => r.hp > 8,
        run: (r) => {
          if (rand(r) < 0.6) {
            r.max += 6;
            r.hp += 6;
            note(r, { gains: [{ kind: 'max', v: 6 }] });
            return 'Yum. You feel a little bigger.';
          }
          r.hp -= 8;
          note(r, { gains: [{ kind: 'hp', v: -8 }] });
          return 'Your tummy rumbles in a bad way.';
        },
      },
      {
        label: 'Pick them to sell (+25 gold)',
        run: (r) => {
          r.gold += 25;
          note(r, { gains: [{ kind: 'gold', v: 25 }] });
          return 'The peddler will love these.';
        },
      },
    ],
  },
  {
    id: 'mole',
    name: 'Tidy Mole',
    text: 'A mole in an apron is sweeping the path. “Got anything you don’t need, dear?”',
    options: [
      {
        label: 'Give away your 2 lowest plain cards',
        can: (r) => plainCards(r).length >= 2 && r.deck.length > 10,
        run: (r) => {
          const out = lowest(r, 2);
          const ids = out.map((c) => c.id);
          r.deck = r.deck.filter((c) => !ids.includes(c.id));
          note(r, { cards: out });
          return 'She tucks them in her apron. Your deck feels lighter:';
        },
      },
      {
        label: 'Help her sweep (+20 gold)',
        run: (r) => {
          r.gold += 20;
          note(r, { gains: [{ kind: 'gold', v: 20 }] });
          return 'She pays you in shiny buttons that spend like gold.';
        },
      },
    ],
  },
  {
    id: 'cricket',
    name: 'Cricket Busker',
    text: 'A cricket fiddles a jolly tune in the dark. The notes bounce all around.',
    options: [
      {
        label: 'Tip 20 gold: a random card gets Echo',
        can: (r) => r.gold >= 20 && plainCards(r).length > 0,
        run: (r) => {
          r.gold -= 20;
          const c = pick(r, plainCards(r));
          c.mod = 'echo';
          note(r, { cards: [c], gains: [{ kind: 'gold', v: -20 }] });
          return 'The tune sticks to one of your cards:';
        },
      },
      {
        label: 'Dance along (+8 HP)',
        run: (r) => {
          note(r, { gains: [{ kind: 'hp', v: heal(r, 8) }] });
          return 'You wiggle until you feel better.';
        },
      },
    ],
  },
  {
    id: 'swap',
    name: 'Hamster Swap Meet',
    text: 'A hamster has laid out trinkets on a hanky. “Swapsies? I only trade up.”',
    options: [
      {
        label: 'Swap your oldest relic for a rarer one',
        can: (r) => r.relics.length > 0,
        run: (r) => {
          const old = r.relics[0];
          const from = relicById(old).rarity;
          const id = randomRelic(r, from === 'common' ? 'uncommon' : 'rare');
          if (!id) return 'The hamster has nothing you want.';
          r.relics = r.relics.filter((x) => x !== old);
          if (old === 'cozy-scarf') (r.max -= 10), (r.hp = Math.min(r.hp, r.max));
          takeRelic(r, id);
          if (r.event) r.event.relic = id;
          return `You hand over your ${relicById(old).name}. The hamster gives you:`;
        },
      },
      { label: 'No swapsies', run: () => 'The hamster stuffs everything back in its cheeks.' },
    ],
  },
  {
    id: 'guard',
    name: 'Sleepy Rat Guard',
    text: 'A rat guard snores on a crate of stolen coins.',
    options: [
      {
        label: 'Tiptoe and grab some (70%: +45 gold, or lose 12 HP)',
        can: (r) => r.hp > 12,
        run: (r) => {
          if (rand(r) < 0.7) {
            r.gold += 45;
            note(r, { gains: [{ kind: 'gold', v: 45 }] });
            return 'Not a squeak. Your pockets jingle.';
          }
          r.hp -= 12;
          note(r, { gains: [{ kind: 'hp', v: -12 }] });
          return 'He wakes up and bonks you with his spoon.';
        },
      },
      { label: 'Let him sleep', run: () => 'Shh. You creep past.' },
    ],
  },
  {
    id: 'shower',
    name: 'Warm Spring',
    text: 'Warm, clean water bubbles up between the stones. A perfect shower.',
    options: [
      {
        label: 'Splash about (heal 25% of max HP)',
        run: (r) => {
          note(r, { gains: [{ kind: 'hp', v: heal(r, Math.round(r.max * 0.25)) }] });
          return 'Squeaky clean and very fluffy.';
        },
      },
      {
        label: 'Drink deep (+4 max HP)',
        run: (r) => {
          r.max += 4;
          r.hp += 4;
          note(r, { gains: [{ kind: 'max', v: 4 }] });
          return 'Fresh and cold. You feel sturdier.';
        },
      },
    ],
  },
  {
    id: 'hive',
    name: 'Bee Hive',
    text: 'A hive hangs overhead, dripping honey. The bees look busy and a bit cross.',
    options: [
      {
        label: 'Reach in (lose 12 HP, find a relic)',
        can: (r) => r.hp > 12,
        run: (r) => {
          r.hp -= 12;
          note(r, { gains: [{ kind: 'hp', v: -12 }] });
          const id = randomRelic(r, 'uncommon');
          if (!id) return 'Stings, and nothing but wax.';
          takeRelic(r, id);
          if (r.event) r.event.relic = id;
          return 'Ow, ow, ow. But stuck in the honey you find:';
        },
      },
      {
        label: 'Lick the drips (+6 HP)',
        run: (r) => {
          note(r, { gains: [{ kind: 'hp', v: heal(r, 6) }] });
          return 'Sweet. The bees pretend not to notice.';
        },
      },
    ],
  },
  {
    id: 'snail',
    name: 'Snail Library',
    text: 'A very slow snail runs a very small library inside an old boot.',
    options: [
      {
        label: 'Study card tricks: sharpen your 3 lowest cards (+3 each)',
        run: (r) => {
          const picked = lowest(r, 3, true);
          picked.forEach((c) => (c.bonus += 3));
          note(r, { cards: picked });
          return 'Page by page, three cards get sharper:';
        },
      },
      {
        label: 'Read a picture book (+10 HP)',
        run: (r) => {
          note(r, { gains: [{ kind: 'hp', v: heal(r, 10) }] });
          return 'A lovely story about a bear who finds honey.';
        },
      },
    ],
  },
  {
    id: 'witch',
    name: 'Mouse Witch',
    text: 'A little mouse stirs a bubbling pot. “Three strong cards for the brew, dear, and I’ll put some heart in your small ones.”',
    guest: 'witch',
    options: [
      {
        label: 'Trade 3 random plain cards (8 to 10): your 5 lowest plain cards become Heart cards (+2 max HP when one scores, twice each)',
        can: (r) => witchTakes(r).length >= 3 && plainCards(r).length >= 8,
        run: (r) => {
          const out = shuffle(r, witchTakes(r)).slice(0, 3);
          r.deck = r.deck.filter((c) => !out.includes(c));
          const cards = lowest(r, 5);
          for (const c of cards) (c.mod = 'heart'), (c.uses = HEART_USES);
          note(r, { cards });
          const names = out.map((c) => `${c.r} of ${c.s[0].toUpperCase()}${c.s.slice(1)}`);
          return `Into the pot go your ${names[0]}, ${names[1]} and ${names[2]}. These cards feel warm now:`;
        },
      },
      { label: 'No thank you', run: () => 'She shrugs and tastes the soup.' },
    ],
  },
  {
    id: 'wraith',
    name: 'Lonely Wraith',
    text: 'It goes dark all of a sudden. Something pale floats up and says “Boo”, rather loudly.',
    guest: 'sewer-wraith',
    // As tough as an elite, so not before elites appear; and one curse at a time.
    when: (r) => (depthOf(r) > 0 || floorOf(r) >= 4) && !isCursed(r),
    options: [
      {
        label: 'Stand and fight (as tough as an elite): win gold and +5 max HP',
        run: (r) => {
          startBattle(r, 'sewer-wraith');
          return '';
        },
      },
      {
        label: 'Skip and flee: 10 Wraith cards haunt your deck until the next elite or boss',
        run: (r) => {
          curse(r);
          note(r, { cards: r.deck.filter((c) => c.s === 'wraith').slice(0, 3) });
          return 'You run, but the chill follows. Wraith cards 1 to 10 slip into your deck, starting with these:';
        },
      },
    ],
  },
];

/** What the witch asks for: strong cards without a mark or sharpening. */
const witchTakes = (r: Run) => plainCards(r).filter((c) => c.r > 7 && !c.bonus);

/** The n lowest-ranked cards (plain ones only, unless any), ties broken at random. */
function lowest(r: Run, n: number, any = false) {
  return shuffle(r, any ? own(r) : plainCards(r))
    .sort((a, b) => a.r + a.bonus - (b.r + b.bonus))
    .slice(0, n);
}

export function chooseEvent(run: Run, i: number) {
  const ev = run.event;
  if (!ev || ev.result) return;
  const def = EVENTS.find((e) => e.id === ev.id)!;
  const opt = def.options[i];
  if (opt.can && !opt.can(run)) return;
  ev.result = opt.run(run);
}

/* ---------- saving ---------- */

const RUN_KEY = 'sunpaw:run';
const STATS_KEY = 'sunpaw:stats';

// The game used to be called Lantern Deep: move its saves to the new keys once.
try {
  for (const k of ['run', 'stats', 'focus']) {
    const old = localStorage.getItem(`lantern-deep:${k}`);
    if (old !== null) {
      if (localStorage.getItem(`sunpaw:${k}`) === null) localStorage.setItem(`sunpaw:${k}`, old);
      localStorage.removeItem(`lantern-deep:${k}`);
    }
  }
} catch {
  /* storage may be off */
}
export interface Stats {
  runs: number;
  wins: number;
  bestFloor: number;
  /** Endless mode: most floors gone down in one run, across dungeons. */
  bestEndless?: number;
  /** Highest spice level unlocked (meta.ts). */
  spice?: number;
  /** Highest spice level a boss was beaten on. */
  bestSpice?: number;
  /** Goal ids completed (meta.ts GOALS). */
  goals?: string[];
  /** Enemy ids beaten at least once (meta.ts naturalist goal). */
  beaten?: string[];
  /** Chapters whose boss was beaten in a story run: the ones endless mode may visit (meta.ts chaptersBeaten). */
  beatenChapters?: ChapterId[];
  /** The tips in the first fight were read or closed. Profiles that had played before them count as having seen them. */
  tipsSeen?: boolean;
  /** How many chapters are open in story mode (the first ones in CHAPTERS). */
  chapters?: number;
  /** The spice level, backpack and chapter picked last time, offered again. */
  last?: { spice: number; pack: string; chapter?: ChapterId };
}

export function loadRun(): Run | null {
  try {
    const r = JSON.parse(localStorage.getItem(RUN_KEY) ?? 'null');
    return r && r.v === 1 ? r : null;
  } catch {
    return null;
  }
}
export function saveRun(run: Run | null) {
  try {
    if (run && run.screen !== 'over' && run.screen !== 'won') localStorage.setItem(RUN_KEY, JSON.stringify(run));
    else localStorage.removeItem(RUN_KEY);
  } catch {
    /* storage may be off */
  }
}
export function loadStats(): Stats {
  try {
    return { runs: 0, wins: 0, bestFloor: 0, ...JSON.parse(localStorage.getItem(STATS_KEY) ?? '{}') };
  } catch {
    return { runs: 0, wins: 0, bestFloor: 0 };
  }
}
export function saveStats(s: Stats) {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(s));
  } catch {
    /* storage may be off */
  }
}
