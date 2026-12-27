// Moving progress to another device: the saved run and the profile as one line of
// text, copied or saved as a file. Nothing is sent anywhere.
//
// "SUNPAW1z." is deflated JSON in base64url, "SUNPAW1j." the same without deflate, for
// browsers that can't. What comes back in is checked, since the game trusts its saves.

import { BACKPACKS, CHAPTERS, HANDS, KINGS, MAX_SPICE, MODS, SUITS, enemyById, relicById, type ChapterId } from './data';
import { EVENTS, type Run, type Stats } from './engine';
import { GOALS } from './meta';

export interface Progress {
  run: Run | null;
  stats: Stats;
}

/** Longer than any real save. */
const MAX_TEXT = 400_000;

const toText = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const toBytes = (t: string) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const through = async (b: Uint8Array<ArrayBuffer>, by: GenericTransformStream) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(by as ReadableWritablePair<Uint8Array, Uint8Array<ArrayBuffer>>)).arrayBuffer());

export async function pack(p: Progress): Promise<string> {
  // A finished run isn't kept, the same as in the browser's own save.
  const run = p.run && p.run.screen !== 'over' && p.run.screen !== 'won' ? p.run : null;
  const bytes = new TextEncoder().encode(JSON.stringify({ run, stats: p.stats }));
  try {
    return 'SUNPAW1z.' + toText(await through(bytes, new CompressionStream('deflate-raw')));
  } catch {
    return 'SUNPAW1j.' + toText(bytes);
  }
}

/** Reads a save code. Throws an Error with words for the player if it can't be used. */
export async function unpack(text: string): Promise<Progress> {
  const t = text.replace(/\s+/g, '');
  const m = /^SUNPAW1([zj])\.([\w-]+)$/.exec(t);
  if (!m || t.length > MAX_TEXT) throw new Error('That doesn’t look like a Sunpaw save code. Copy the whole code and try again.');
  let data: { run?: unknown; stats?: unknown };
  try {
    let bytes: Uint8Array<ArrayBuffer> = toBytes(m[2]);
    if (m[1] === 'z') bytes = await through(bytes, new DecompressionStream('deflate-raw'));
    data = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error('This save code is damaged or cut short. Copy the whole code and try again.');
  }
  const stats = readStats(data?.stats);
  if (!stats) throw new Error('This save code has no progress in it.');
  if (data.run && !goodRun(data.run)) throw new Error('The run in this save can’t be read here. It may come from a newer version of the game: reload the page and try again.');
  return { stats, run: (data.run as Run) || null };
}

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const count = (x: unknown) => (isNum(x) ? Math.max(0, Math.floor(x)) : 0);
const some = (x: unknown) => (isNum(x) ? count(x) : undefined);
const ids = <T extends string>(x: unknown, ok: (id: string) => boolean) => (Array.isArray(x) ? ([...new Set(x)].filter((v) => typeof v === 'string' && ok(v)) as T[]) : undefined);
const isChapter = (id: unknown) => CHAPTERS.some((c) => c.id === id);

function readStats(x: unknown): Stats | null {
  if (!isObj(x) || !isNum(x.runs)) return null;
  const last = isObj(x.last) ? x.last : null;
  const s: Stats = {
    runs: count(x.runs),
    wins: count(x.wins),
    bestFloor: count(x.bestFloor),
    bestEndless: some(x.bestEndless),
    spice: x.spice === undefined ? undefined : Math.min(MAX_SPICE, count(x.spice)),
    bestSpice: isNum(x.bestSpice) ? Math.min(MAX_SPICE, x.bestSpice) : undefined,
    goals: ids(x.goals, (id) => GOALS.some((g) => g.id === id)),
    beaten: ids(x.beaten, (id) => !!enemyById(id)),
    chapters: x.chapters === undefined ? undefined : Math.min(CHAPTERS.length, Math.max(1, count(x.chapters))),
    beatenChapters: ids(x.beatenChapters, isChapter),
    tipsSeen: typeof x.tipsSeen === 'boolean' ? x.tipsSeen : undefined,
    last: last && BACKPACKS.some((b) => b.id === last.pack) ? { spice: Math.min(MAX_SPICE, count(last.spice)), pack: last.pack as string, chapter: isChapter(last.chapter) ? (last.chapter as ChapterId) : undefined } : undefined,
  };
  return s;
}

const goodCard = (c: unknown) =>
  isObj(c) && isNum(c.id) && isNum(c.r) && c.r >= 1 && c.r <= 10 && isNum(c.bonus) && (c.s === 'wraith' || SUITS.some((s) => s.id === c.s)) && (c.mod === undefined || Object.hasOwn(MODS, c.mod as string));
const goodCards = (x: unknown) => Array.isArray(x) && x.every(goodCard);
const goodRelic = (x: unknown) => x === null || x === undefined || (typeof x === 'string' && !!relicById(x));

/** Whether every part of a run that the game looks up or loops over is there and known. */
function goodRun(r: unknown): boolean {
  if (!isObj(r) || r.v !== 1) return false;
  if (![r.rng, r.hp, r.max, r.gold, r.nextId, r.fights, r.best].every(isNum)) return false;
  if (!goodCards(r.deck) || !Array.isArray(r.log) || !r.log.every((l) => typeof l === 'string' || (isObj(l) && typeof l.text === 'string'))) return false;
  if (!Array.isArray(r.relics) || !r.relics.every((id) => typeof id === 'string' && goodRelic(id))) return false;
  const map = r.map;
  if (!Array.isArray(map) || !map.length) return false;
  const types = ['fight', 'elite', 'event', 'camp', 'shop', 'treasure', 'boss'];
  const isNode = (id: unknown) => Number.isInteger(id) && (id as number) >= 0 && (id as number) < map.length;
  if (!map.every((n, i) => isObj(n) && n.id === i && isNum(n.floor) && isNum(n.col) && types.includes(n.type as string) && Array.isArray(n.next) && n.next.every(isNode))) return false;
  if (!Array.isArray(r.path) || !r.path.every(isNode)) return false;
  if (r.chapter !== undefined && !isChapter(r.chapter)) return false;
  if (r.pool !== undefined && !(Array.isArray(r.pool) && r.pool.every(isChapter))) return false;
  if (r.mode !== undefined && r.mode !== 'story' && r.mode !== 'endless') return false;
  if (![r.depth, r.spice].every((n) => n === undefined || (isNum(n) && n >= 0)) || (r.spice !== undefined && (r.spice as number) > MAX_SPICE)) return false;
  for (const k of ['extras', 'goals', 'seenEvents', 'seenKings']) if (r[k] !== undefined && !(Array.isArray(r[k]) && (r[k] as unknown[]).every((v) => typeof v === 'string'))) return false;
  if (r.goals && !(r.goals as string[]).every((id) => GOALS.some((g) => g.id === id))) return false;
  if (r.hands !== undefined && !(isObj(r.hands) && Object.keys(r.hands).every((h) => HANDS.some(([n]) => n === h)))) return false;
  switch (r.screen) {
    case 'map':
      return true;
    case 'battle': {
      const b = r.battle;
      if (!isObj(b) || !isObj(b.enemy)) return false;
      const e = b.enemy;
      return (
        typeof e.id === 'string' && !!enemyById(e.id) && [e.hp, e.max, e.blk, e.str, e.bleed, e.step].every(isNum) && [b.draw, b.disc, b.hand].every(goodCards) && [b.plays, b.discs, b.blk, b.weak, b.dim, b.turn, b.playedThisTurn, b.playedThisFight].every(isNum)
      );
    }
    case 'reward':
      return isObj(r.reward) && isNum(r.reward.gold) && goodCards(r.reward.cards) && goodRelic(r.reward.relic);
    case 'shop':
      return isObj(r.shop) && isNum(r.shop.removePrice) && isNum(r.shop.healPrice) && Array.isArray(r.shop.items) && r.shop.items.every((it) => isObj(it) && isNum(it.price) && (it.kind === 'card' ? goodCard(it.card) : typeof it.relic === 'string' && goodRelic(it.relic)));
    case 'event': {
      const ev = r.event;
      return isObj(ev) && EVENTS.some((e) => e.id === ev.id) && goodRelic(ev.relic) && (ev.cards === undefined || goodCards(ev.cards)) && (ev.gains === undefined || (Array.isArray(ev.gains) && ev.gains.every((g) => isObj(g) && isNum(g.v) && ['hp', 'max', 'gold'].includes(g.kind as string))));
    }
    case 'treasure':
      return isObj(r.treasure) && goodRelic(r.treasure.relic);
    case 'camp': {
      const c = r.camp;
      return isObj(c) && (c.king === undefined || KINGS.some((k) => k.id === c.king)) && (c.card === undefined || goodCard(c.card)) && (c.cards === undefined || goodCards(c.cards));
    }
    default:
      return false;
  }
}
