import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import { BACKPACKS, ENEMIES, HANDS, MAX_SPICE, MODS, RELICS, SPICE, SUITS, enemyById, relicById, type EnemyTier, type Intent, type Mod, type Rarity, type Suit } from './data';
import {
  EVENTS,
  FLOORS,
  backToMap,
  buy,
  chooseEvent,
  discard,
  endTurn,
  enterNode,
  floorOf,
  fmtMult,
  handSize,
  intentOf,
  loadRun,
  loadStats,
  newRun,
  playHand,
  reachable,
  rest,
  restAmount,
  saveRun,
  saveStats,
  scoreHand,
  sharpen,
  shopHeal,
  shopHpUp,
  HP_UP,
  depthOf,
  isEndless,
  totalFloor,
  shopRemove,
  spiceOf,
  takeRelic,
  takeRewardCard,
  type Card,
  type Gain,
  type Fx,
  type Part,
  type Score,
  type LogEntry,
  type Run,
  type Stats,
} from './engine';
import { Icon, iconPath } from './icons';
import { beruArt, EnemySprite, Fighter, fighterBox, PeddlerSprite, PlayerSprite } from './sprites';
import { faqs, steps } from './help';
import { ROOMS, UI, type RoomArt } from './ui-art';
import { GOALS, backpackOpen, goalById, goalsDone, migrateProfile, progress, rewardsOf, spiceUnlocked, unlockedRelics } from './meta';
import { applySoundSettings, loadSoundSettings, saveSoundSettings, setMood, sfx, unlock, type SoundSettings } from './audio';
import '@fontsource-variable/fredoka';
import '@fontsource/bagel-fat-one/latin-400.css';
import './game.css';
import './fight.css';

type Float = Fx & { key: number };
type Picker = { title: string; note: string; onPick: (id: number) => void } | null;
type Mode = 'story' | 'endless';
/** A goal just completed or a spice level just unlocked, shown for a few seconds. */
type Toast = { key: number; title: string; body: string };

const suitName = (s: string) => SUITS.find((x) => x.id === s)!.name;
const reduceMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function Sunpaw() {
  const [run, setRun] = useState<Run | null>(() => loadRun());
  const [stats, setStats] = useState<Stats>(() => migrateProfile(loadStats()));
  const statsRef = useRef(stats);
  statsRef.current = stats;
  const [setup, setSetup] = useState<Mode | null>(null);
  const [showGoals, setShowGoals] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [playing, setPlaying] = useState(false);
  const [sel, setSel] = useState<number[]>([]);
  const [floats, setFloats] = useState<Float[]>([]);
  const [shatters, setShatters] = useState<Float[]>([]);
  const [deckTab, setDeckTab] = useState<'cards' | 'relics'>('cards');
  const [showDeck, setShowDeck] = useState(false);
  const [showGallery, setShowGallery] = useState(false);
  const [picker, setPicker] = useState<Picker>(null);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const [bySuit, setBySuit] = useState(false);
  // Wide screens can keep the details open beside the fight; it stays open from fight to fight.
  const [showSide, setShowSide] = useState(false);
  const [battleEnding, setBattleEnding] = useState(false);
  const [snd, setSnd] = useState<SoundSettings>(() => loadSoundSettings());
  const [showSettings, setShowSettings] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const runRef = useRef(run);
  runRef.current = run;
  const floatKey = useRef(0);
  const endTimer = useRef<number | null>(null);
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => saveRun(run), [run]);

  // Sound: browsers allow audio only after a tap or key press, so the first one starts it.
  // Every button in the game gives a soft tap; buttons with their own sound opt out.
  useEffect(() => {
    applySoundSettings(snd);
    saveSoundSettings(snd);
  }, [snd]);
  useEffect(() => {
    const wake = () => unlock();
    const click = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.('button, [role="button"], summary');
      if (el && el.closest('.ld') && !el.closest('[data-sfx="off"]') && !(el as HTMLButtonElement).disabled) sfx('tap');
    };
    document.addEventListener('pointerdown', wake, true);
    document.addEventListener('keydown', wake, true);
    document.addEventListener('click', click, true);
    return () => {
      document.removeEventListener('pointerdown', wake, true);
      document.removeEventListener('keydown', wake, true);
      document.removeEventListener('click', click, true);
    };
  }, []);
  // Music follows the screen: calm between fights, livelier in fights, darker for the Rat King.
  const screen = playing && run ? run.screen : 'title';
  const bossFight = !!run?.battle?.boss;
  useEffect(() => {
    if (screen === 'over' || screen === 'won') setMood('off');
    else if (screen === 'battle') setMood(bossFight ? 'boss' : 'battle');
    else setMood('calm');
  }, [screen, bossFight]);
  useEffect(
    () => () => {
      if (endTimer.current) clearTimeout(endTimer.current);
    },
    [],
  );

  const inRun = playing && !!run;
  useEffect(() => {
    if (inRun) window.scrollTo({ top: 0 });
  }, [inRun]);

  // In portrait the fight and the map fit exactly, so the page doesn't scroll at all.
  const locked = inRun && (run?.screen === 'battle' || run?.screen === 'map' || battleEnding);
  useEffect(() => {
    document.documentElement.classList.toggle('ld-locked', locked);
    if (locked) window.scrollTo({ top: 0 });
    return () => document.documentElement.classList.remove('ld-locked');
  }, [locked]);

  // The page is already all game; full screen also hides the browser's own bars,
  // where the browser allows it (not on iPhone, whose Safari has no full screen for pages).
  const fs = useFullscreen();

  /** Apply a rule from engine.ts to a copy of the run. */
  function act(fn: (r: Run) => Fx[] | void) {
    const prev = runRef.current;
    if (!prev) return;
    const next = structuredClone(prev);
    const fx = fn(next);
    // Goals and spice unlocks last between runs, so they go in the profile.
    const pr = progress(prev, next, statsRef.current);
    if (pr.done.length) next.goals = [...(next.goals ?? []), ...pr.done];
    let profile = pr.stats;
    const enemyDied =
      prev.screen === 'battle' &&
      (next.screen === 'reward' || next.screen === 'won') &&
      next.battle != null &&
      next.battle.enemy.hp <= 0;
    runRef.current = next;
    setRun(next);
    if (enemyDied) {
      if (endTimer.current) clearTimeout(endTimer.current);
      setBattleEnding(true);
      endTimer.current = window.setTimeout(
        () => {
          endTimer.current = null;
          setBattleEnding(false);
        },
        reduceMotion() ? 0 : 650,
      );
    }
    if (next.screen !== prev.screen) {
      setSel([]);
      if (next.screen === 'over' || next.screen === 'won') {
        profile = isEndless(next)
          ? { ...profile, bestEndless: Math.max(profile.bestEndless ?? 0, next.best) }
          : { ...profile, bestFloor: Math.max(profile.bestFloor, next.best), wins: profile.wins + (next.screen === 'won' ? 1 : 0) };
      }
      window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
    }
    if (profile !== statsRef.current) {
      statsRef.current = profile;
      setStats(profile);
      saveStats(profile);
    }
    const news: Omit<Toast, 'key'>[] = pr.done.map((id) => ({ title: `Goal: ${goalById(id).name}`, body: rewardsOf(id).length ? `Unlocked ${rewardsOf(id).join(', ')}` : goalById(id).text }));
    if (pr.spice) news.push({ title: `Spice ${pr.spice} unlocked`, body: `${SPICE[pr.spice].name}: ${SPICE[pr.spice].text}` });
    // When the run ends here, the end screen lists them instead.
    if (news.length && next.screen !== 'won' && next.screen !== 'over') {
      const add = news.map((t) => ({ ...t, key: floatKey.current++ }));
      setToasts((ts) => [...ts, ...add]);
      setTimeout(() => setToasts((ts) => ts.filter((t) => !add.includes(t))), 4500);
      sfx('relic', 0, 0.5);
    }
    playCues(prev, next, fx || [], enemyDied);
    if (fx && fx.length) {
      const add = fx.filter((f) => f.kind !== 'shatter').map((f) => ({ ...f, key: floatKey.current++ }));
      setFloats((fl) => [...fl, ...add]);
      setTimeout(() => setFloats((fl) => fl.filter((f) => !add.includes(f))), 1000);
      // A shattered glass card gets its own, longer effect over the screen.
      const broke = fx.filter((f) => f.kind === 'shatter' && f.card).map((f) => ({ ...f, key: floatKey.current++ }));
      if (broke.length) {
        setShatters((sh) => [...sh, ...broke]);
        setTimeout(() => setShatters((sh) => sh.filter((f) => !broke.includes(f))), 2200);
      }
    }
  }

  /** Sounds for what an action changed. The hand chime and discard swish are played by their buttons. */
  function playCues(prev: Run, next: Run, fx: Fx[], enemyDied: boolean) {
    const amount = (f: Fx) => Math.abs(parseInt(f.text, 10)) || 0;
    const enemyMax = prev.battle?.enemy.max ?? 1;
    const hits = fx.filter((f) => f.target === 'enemy' && f.kind === 'dmg');
    if (hits.length) sfx(hits.some((f) => amount(f) >= enemyMax * 0.2) ? 'bigHit' : 'hit', 0, 0.12);
    else if (fx.some((f) => f.target === 'enemy' && f.text === 'blocked')) sfx('blocked', 0, 0.12);
    if (fx.some((f) => f.target === 'player' && f.kind === 'dmg')) sfx('hurt');
    else if (fx.some((f) => f.target === 'player' && f.text === 'blocked')) sfx('blocked');
    if (fx.some((f) => f.kind === 'blk')) sfx('block', 0, 0.2);
    if (fx.some((f) => f.target === 'player' && f.kind === 'heal')) sfx('heal', 0, 0.25);
    if (fx.some((f) => f.kind === 'shatter')) sfx('pop', 0, 0.3);

    if (next.screen === 'won' && prev.screen !== 'won') sfx('won', 0, 0.4);
    else if (next.screen === 'over' && prev.screen !== 'over') sfx('lost', 0, 0.3);
    else if (enemyDied) sfx('victory', 0, 0.35);
    else if (prev.screen === 'map' && next.screen !== 'map') sfx(next.screen === 'battle' ? 'encounter' : 'step');
    else if (prev.screen !== 'battle') {
      if (next.relics.length > prev.relics.length) sfx('relic');
      else if (next.deck.length > prev.deck.length) sfx('card');
      else if (next.deck.length < prev.deck.length) sfx('discard');
      else if (next.gold !== prev.gold) sfx('coin');
      else if (next.hp > prev.hp) sfx('heal');
    }
  }

  /** New run: once anything is unlocked, first pick a backpack and spice level. */
  function startNew(mode: Mode = run?.mode ?? 'story') {
    if (spiceUnlocked(stats) > 0 || BACKPACKS.some((b) => b.unlock && backpackOpen(stats, b.id))) setSetup(mode);
    else beginRun(mode, 0, 'classic');
  }

  function beginRun(mode: Mode, spice: number, pack: string) {
    setSetup(null);
    const r = newRun(Date.now(), mode, { spice, pack, extras: unlockedRelics(stats) });
    const s = { ...stats, runs: stats.runs + 1, last: { spice, pack } };
    setStats(s);
    saveStats(s);
    runRef.current = r;
    setRun(r);
    setSel([]);
    if (endTimer.current) clearTimeout(endTimer.current);
    setBattleEnding(false);
    setPlaying(true);
  }

  // When the last hand of the turn is played, the enemy acts after a short pause.
  const outOfPlays = run?.screen === 'battle' && run.battle?.plays === 0;
  useEffect(() => {
    if (!outOfPlays) return;
    const t = setTimeout(() => act(endTurn), 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outOfPlays, run?.battle?.turn]);

  if (!playing || !run) {
    return (
      <Title run={run} stats={stats} fs={fs} onNew={() => startNew('story')} onEndless={() => startNew('endless')} onContinue={() => setPlaying(true)} onGallery={() => setShowGallery(true)} onGoals={() => setShowGoals(true)} onSettings={() => setShowSettings(true)} onHelp={() => setShowHelp(true)}>
        {showGallery && <Gallery run={run} stats={stats} onClose={() => setShowGallery(false)} />}
        {showGoals && <GoalsPanel stats={stats} onClose={() => setShowGoals(false)} />}
        {setup && <RunSetup mode={setup} stats={stats} replaces={!!run} onStart={beginRun} onClose={() => setSetup(null)} />}
        {showSettings && (
          <Modal title="Settings" onClose={() => setShowSettings(false)}>
            <ThemePanel />
            <SoundPanel snd={snd} setSnd={setSnd} />
          </Modal>
        )}
        {showHelp && (
          <Modal title="How to play" onClose={() => setShowHelp(false)}>
            <HelpPanel />
          </Modal>
        )}
      </Title>
    );
  }

  const inBattle = run.screen === 'battle' || battleEnding;

  // In a fight: how many cards are left to draw, and which deck cards are out of the draw pile.
  const pile =
    inBattle && run.battle
      ? (() => {
          const inDraw = new Set(run.battle.draw.map((c) => c.id));
          return { left: run.battle.draw.length, drawn: new Set(run.deck.filter((c) => !inDraw.has(c.id)).map((c) => c.id)) };
        })()
      : null;

  const openDeck = () => {
    setDeckTab('cards');
    setShowDeck(true);
  };
  // fight.css sizes the cards, and from them the whole scene, by how many cards the hand can hold.
  const holds = inBattle && run.battle ? Math.max(handSize(run), run.battle.hand.length) : 0;

  return (
    <div
      className={`ld ld-fit${inBattle ? ' ld-lantern' : run.screen === 'map' ? ' ld-fill' : ''}`}
      style={holds ? ({ '--n': holds, '--half': Math.ceil(holds / 2) } as CSSProperties) : undefined}
      ref={topRef}
    >
      {inBattle ? (
        <FightTags run={run} left={pile?.left ?? run.deck.length} onDeck={openDeck} onMenu={() => setConfirmQuit(true)} />
      ) : (
      <div className="ld-top">
        <div className="ld-hud">
          <HudStat icon="heart" art="hud-heart" label={`Health ${run.hp} of ${run.max}`} cls="hp">
            <b>{run.hp}</b>
            <span className="ld-max">/{run.max}</span>
            <i className="ld-hud-bar" style={{ '--v': `${(100 * run.hp) / run.max}%` } as CSSProperties} />
          </HudStat>
          <HudStat icon="gold" art="hud-coin" label={`${run.gold} gold`} cls="gold">
            <b>{run.gold}</b>
          </HudStat>
          <HudStat icon="lantern" art="hud-floor" label={isEndless(run) ? `Endless depth ${depthOf(run) + 1}, floor ${floorOf(run) || 0} of ${FLOORS}` : `Floor ${floorOf(run) || 0} of ${FLOORS}`} cls="floor">
            {isEndless(run) && <span className="ld-hud-depth">D{depthOf(run) + 1}</span>}
            <b>{floorOf(run) || 0}</b>
            <span className="ld-max">/{FLOORS}</span>
          </HudStat>
          {spiceOf(run) > 0 && (
            <HudStat icon="pepper" art="hud-spice" label={`Spice ${spiceOf(run)}`} cls="spice">
              <b>{spiceOf(run)}</b>
            </HudStat>
          )}
        </div>
        <div className="ld-top-actions">
          <button
            type="button"
            className="ld-icon-btn ld-deck-btn"
            onClick={openDeck}
            aria-label={`Your deck, ${run.deck.length} cards`}
          >
            {UI['hud-deck'] ? <img className="ld-hud-art" src={UI['hud-deck']} alt="" width={40} height={40} draggable={false} /> : <Icon name="deck" size={17} />}
            <span className="mono">{run.deck.length}</span>
          </button>
          <button
            type="button"
            className="ld-icon-btn"
            onClick={() => setSnd({ ...snd, muted: !snd.muted })}
            aria-label={snd.muted ? 'Turn sound on' : 'Mute sound'}
            aria-pressed={snd.muted}
            title={snd.muted ? 'Sound off' : 'Sound on'}
          >
            <Icon name={snd.muted ? 'mute' : 'sound'} size={18} />
          </button>
          <button type="button" className="ld-icon-btn" onClick={() => setConfirmQuit(true)} aria-label="Menu">
            <Icon name="menu" size={18} />
          </button>
        </div>
      </div>
      )}

      {shatters.map((f, i) => (
        <div key={f.key} className="ld-shatter" role="status" style={{ marginTop: i * 40 }}>
          <div className="ld-shatter-card">
            <span className="ld-shard a">
              <FightCard card={f.card!} />
            </span>
            <span className="ld-shard b" aria-hidden="true">
              <FightCard card={f.card!} />
            </span>
          </div>
          <b>{f.text}</b>
        </div>
      ))}
      {run.screen === 'map' && <MapView run={run} onEnter={(id) => act((r) => enterNode(r, id))} />}
      {inBattle && (
        <BattleView
          run={run}
          sel={sel}
          setSel={setSel}
          floats={floats}
          bySuit={bySuit}
          setBySuit={setBySuit}
          dying={battleEnding}
          showSide={showSide}
          setShowSide={setShowSide}
          onPlay={() => {
            const ids = sel;
            setSel([]);
            const r = runRef.current;
            const sc = r?.battle && scoreHand(r, r.battle.hand.filter((c) => ids.includes(c.id)));
            if (sc) sfx('hand', 1 - HANDS.findIndex((h) => h[0] === sc.name) / (HANDS.length - 1));
            act((r) => playHand(r, ids));
          }}
          onDiscard={() => {
            const ids = sel;
            setSel([]);
            sfx('discard');
            act((r) => discard(r, ids));
          }}
          onEnd={() => {
            setSel([]);
            act(endTurn);
          }}
        />
      )}
      {run.screen === 'reward' && !battleEnding && <RewardView run={run} act={act} />}
      {run.screen === 'shop' && (
        <ShopView
          run={run}
          act={act}
          onRemove={() =>
            setPicker({
              title: 'Remove a card',
              note: `Costs ${run.shop!.removePrice} gold. The card leaves your deck for the rest of the run.`,
              onPick: (id) => act((r) => shopRemove(r, id)),
            })
          }
        />
      )}
      {run.screen === 'camp' && (
        <CampView
          run={run}
          act={act}
          onSharpen={() =>
            setPicker({
              title: 'Sharpen a card',
              note: 'The card adds +4 to the score base whenever it scores, for the rest of the run.',
              onPick: (id) => act((r) => sharpen(r, id)),
            })
          }
        />
      )}
      {run.screen === 'event' && <EventView run={run} act={act} />}
      {run.screen === 'treasure' && <TreasureView run={run} act={act} />}
      {(run.screen === 'over' || run.screen === 'won') && !battleEnding && (
        <EndView run={run} stats={stats} onNew={() => startNew(run.mode ?? 'story')} onTitle={() => setPlaying(false)} />
      )}
      {setup && <RunSetup mode={setup} stats={stats} replaces={false} onStart={beginRun} onClose={() => setSetup(null)} />}
      {showGoals && <GoalsPanel stats={stats} onClose={() => setShowGoals(false)} />}
      <div className="ld-toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.key} className="ld-toast">
            <Icon name="trophy" size={20} />
            <span>
              <b>{t.title}</b>
              <span>{t.body}</span>
            </span>
          </div>
        ))}
      </div>

      {showDeck && (
        <Modal
          title={pile ? `Your deck · ${pile.left} of ${run.deck.length} left to draw` : `Your deck · ${run.deck.length} cards`}
          onClose={() => setShowDeck(false)}
          top={
            <>
              <div className="ld-tabs" role="tablist">
                <button type="button" role="tab" className="ld-tab" aria-selected={deckTab === 'cards'} onClick={() => setDeckTab('cards')}>
                  Cards {run.deck.length}
                </button>
                <button type="button" role="tab" className="ld-tab" aria-selected={deckTab === 'relics'} onClick={() => setDeckTab('relics')}>
                  Relics {run.relics.length}
                </button>
              </div>
              {deckTab === 'cards' && pile && <p className="ld-muted">Faded cards are in your hand or already used. When the draw pile runs out, they’re shuffled back in.</p>}
            </>
          }
        >
          {deckTab === 'cards' ? (
            <DeckGrid cards={run.deck} drawn={pile?.drawn} />
          ) : run.relics.length ? (
            <div className="ld-relic-list">
              {run.relics.map((id) => (
                <RelicCard key={id} id={id} />
              ))}
            </div>
          ) : (
            <p className="ld-muted">No relics yet. Elites, honey pots, the peddler and some curious spots give them.</p>
          )}
        </Modal>
      )}
      {picker && (
        <Modal title={picker.title} onClose={() => setPicker(null)}>
          <p className="ld-muted">{picker.note}</p>
          <DeckGrid
            cards={run.deck}
            onPick={(id) => {
              picker.onPick(id);
              setPicker(null);
            }}
          />
        </Modal>
      )}
      {showGallery && <Gallery run={run} stats={stats} onClose={() => setShowGallery(false)} />}
      {confirmQuit && (
        <Modal title="Menu" onClose={() => setConfirmQuit(false)}>
          <p className="ld-muted">Your run is saved on this device. You can leave and pick it up later.</p>
          <button
            type="button"
            className="ld-menu-link"
            onClick={() => {
              setConfirmQuit(false);
              setShowGallery(true);
            }}
          >
            <Icon name="deck" size={17} />
            <span>
              <b>Gallery</b>
              <span className="ld-muted">Every card, enhancement, relic, enemy and hand</span>
            </span>
          </button>
          <button
            type="button"
            className="ld-menu-link"
            onClick={() => {
              setConfirmQuit(false);
              setShowGoals(true);
            }}
          >
            <Icon name="trophy" size={17} />
            <span>
              <b>Goals</b>
              <span className="ld-muted">
                {goalsDone(stats).size} of {GOALS.length} done{spiceOf(run) ? ` · this run is spice ${spiceOf(run)}` : ''}
              </span>
            </span>
          </button>
          <details className="ld-help">
            <summary>Settings</summary>
            <ThemePanel />
            <SoundPanel snd={snd} setSnd={setSnd} />
          </details>
          <details className="ld-help">
            <summary>How to play</summary>
            <HelpPanel />
          </details>
          <div className="ld-row">
            {fs.can && (
              <button
                type="button"
                className="ld-btn"
                onClick={() => {
                  setConfirmQuit(false);
                  fs.toggle();
                }}
              >
                <Icon name={fs.on ? 'shrink' : 'expand'} size={16} />
                {fs.on ? 'Exit full screen' : 'Full screen'}
              </button>
            )}
            <button
              type="button"
              className="ld-btn"
              onClick={() => {
                setConfirmQuit(false);
                setPlaying(false);
              }}
            >
              Back to title
            </button>
            <button
              type="button"
              className="ld-btn ld-danger"
              onClick={() => {
                setConfirmQuit(false);
                act((r) => {
                  r.screen = 'over';
                });
              }}
            >
              Abandon run
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ---------- HUD and room frames ---------- */

/** One stat on the HUD: a felt icon (or the line icon until the art exists) beside its value. */
function HudStat({ icon, art, label, cls, children }: { icon: string; art: string; label: string; cls: string; children: ReactNode }) {
  return (
    <span className={`ld-hud-stat ${cls}`} title={label} aria-label={label} role="img">
      <span className="ld-hud-icon" aria-hidden="true">
        {UI[art] ? <img className="ld-hud-art" src={UI[art]} alt="" width={64} height={64} draggable={false} /> : <Icon name={icon} size={18} />}
      </span>
      <span className="ld-hud-val" aria-hidden="true">
        {children}
      </span>
    </span>
  );
}

/** The fight's counters: felt tags hung from the pipe. Health is under Beru, and sound is in the menu. */
function FightTags({ run, left, onDeck, onMenu }: { run: Run; left: number; onDeck: () => void; onMenu: () => void }) {
  const floor = floorOf(run) || 0;
  const depth = depthOf(run) + 1;
  return (
    <div className="ld-tags">
      <span className="ld-tag" role="img" aria-label={`${run.gold} gold`} title={`${run.gold} gold`}>
        {UI['hud-coin'] ? <img src={UI['hud-coin']} alt="" width={26} height={26} draggable={false} /> : <Icon name="gold" size={18} />}
        {run.gold}
      </span>
      <span
        className="ld-tag"
        role="img"
        aria-label={isEndless(run) ? `Endless depth ${depth}, floor ${floor} of ${FLOORS}` : `Floor ${floor} of ${FLOORS}`}
        title={isEndless(run) ? `Depth ${depth}, floor ${floor} of ${FLOORS}` : `Floor ${floor} of ${FLOORS}`}
      >
        <small>{isEndless(run) ? `D${depth}` : 'Floor'}</small>
        {floor}
      </span>
      {spiceOf(run) > 0 && (
        <span className="ld-tag" role="img" aria-label={`Spice ${spiceOf(run)}`} title={`Spice ${spiceOf(run)}`}>
          {UI['hud-spice'] ? <img src={UI['hud-spice']} alt="" width={24} height={24} draggable={false} /> : <Icon name="pepper" size={17} />}
          {spiceOf(run)}
        </span>
      )}
      <button type="button" className="ld-tag ld-tag-deck" onClick={onDeck} aria-label={`Your deck: ${left} of ${run.deck.length} cards left to draw`}>
        <small>Deck</small>
        {left}
      </button>
      <button type="button" className="ld-tag" onClick={onMenu} aria-label="Menu">
        <Icon name="menu" size={22} />
      </button>
    </div>
  );
}

/** A room: its illustrated scene with the name on a felt ribbon, and the paper panel with what you can do there. */
function RoomFrame({ art, title, sub, sprite, children, cls = '' }: { art: RoomArt; title: string; sub?: ReactNode; sprite?: ReactNode; children: ReactNode; cls?: string }) {
  const src = ROOMS[art];
  return (
    <div className={`ld-roomx ld-room-${art} ${cls}`}>
      <figure className="ld-scene" style={src ? ({ '--scene': `url("${src}")` } as CSSProperties) : undefined}>
        {sprite && <span className="ld-scene-sprite ld-sprite">{sprite}</span>}
        <figcaption className="ld-ribbon">
          <h3>{title}</h3>
        </figcaption>
      </figure>
      <section className="ld-panel ld-room">
        {sub && <p className="ld-room-sub">{sub}</p>}
        {children}
      </section>
    </div>
  );
}

/* ---------- title ---------- */

function SunPawMark() {
  return (
    <svg className="ld-logo-mark" viewBox="0 0 32 32" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M16 2v3M16 27v3M2 16h3M27 16h3M6 6l2 2M24 24l2 2M26 6l-2 2M8 24l-2 2" />
      </g>
      <g fill="currentColor">
        <ellipse cx="16" cy="20" rx="6.2" ry="5" />
        <ellipse cx="10" cy="13.5" rx="2.4" ry="3" />
        <ellipse cx="15" cy="11.5" rx="2.4" ry="3.2" />
        <ellipse cx="20" cy="12" rx="2.4" ry="3.2" />
        <ellipse cx="23.2" cy="16" rx="2.2" ry="2.8" />
      </g>
    </svg>
  );
}

function Title({ run, stats, fs, onNew, onEndless, onContinue, onGallery, onGoals, onSettings, onHelp, children }: { run: Run | null; stats: Stats; fs: Fullscreen; onNew: () => void; onEndless: () => void; onContinue: () => void; onGallery: () => void; onGoals: () => void; onSettings: () => void; onHelp: () => void; children?: ReactNode }) {
  const legend = goalsDone(stats).has('spice10');
  return (
    <div className="ld ld-title">
      <div className="ld-title-art" role="img" aria-label="Beru the baby sun bear facing the Rat King across a golden-lit sewer." />
      <div className="ld-title-tools">
        <ThemeButton />
        {fs.can && (
          <button type="button" className="ld-icon-btn" onClick={fs.toggle} aria-label={fs.on ? 'Exit full screen' : 'Full screen'} title={fs.on ? 'Exit full screen' : 'Full screen'}>
            <Icon name={fs.on ? 'shrink' : 'expand'} size={18} />
          </button>
        )}
      </div>
      <div className="ld-title-body">
        <h2 className="ld-logo">
          Sunpaw
          <SunPawMark />
          {legend && (
            <span className="ld-legend-badge" title="Sun bear legend: you beat spice 10">
              <Icon name="crown" size={26} title="Sun bear legend" />
            </span>
          )}
        </h2>
        <p className="ld-muted">One baby sun bear, twelve floors of sewer, forty cards. Play poker hands to win back the town’s honey from the Rat King.</p>
        <div className="ld-row">
          {run && (
            <button type="button" className="ld-btn ld-pri" onClick={onContinue}>
              Continue · {isEndless(run) ? `endless, depth ${depthOf(run) + 1} floor ${floorOf(run) || 1}` : `floor ${floorOf(run) || 1}`}
              {spiceOf(run) ? `, spice ${spiceOf(run)}` : ''}
            </button>
          )}
          <button type="button" className={run ? 'ld-btn' : 'ld-btn ld-pri'} onClick={onNew}>
            {run ? 'New run' : 'Start a run'}
          </button>
          <button type="button" className="ld-btn" onClick={onEndless}>
            Endless run
          </button>
          <button type="button" className="ld-btn" onClick={onGoals}>
            Goals
            <span className="ld-count mono">
              {goalsDone(stats).size}/{GOALS.length}
            </span>
          </button>
          <button type="button" className="ld-btn" onClick={onGallery}>
            Gallery
          </button>
          <button type="button" className="ld-btn" onClick={onHelp}>
            How to play
          </button>
          <button type="button" className="ld-btn" onClick={onSettings}>
            Settings
          </button>
        </div>
        <p className="ld-note">Endless: after the Rat King a deeper, harder sewer begins. The peddler also sells max HP. How deep can you go?</p>
        {run && <p className="ld-note">Starting a new run replaces the saved one.</p>}
        {stats.runs > 0 && (
          <p className="ld-note mono">
            runs {stats.runs} · wins {stats.wins} · deepest floor {stats.bestFloor}
            {stats.bestEndless ? ` · endless best ${endlessLabel(stats.bestEndless)}` : ''}
            {(stats.bestSpice ?? -1) > 0 ? ` · hottest win spice ${stats.bestSpice}` : ''}
          </p>
        )}
      </div>
      {children}
    </div>
  );
}

/** e.g. 27 floors -> "depth 3, floor 3". */
const endlessLabel = (total: number) => `depth ${Math.floor((total - 1) / FLOORS) + 1}, floor ${((total - 1) % FLOORS) + 1}`;

/* ---------- map ---------- */

const NODE_NAMES: Record<string, string> = {
  fight: 'Fight',
  elite: 'Elite',
  event: 'Curious spot',
  camp: 'Nap spot',
  shop: 'Peddler',
  treasure: 'Honey pot',
  boss: 'The Rat King',
};

function MapView({ run, onEnter }: { run: Run; onEnter: (id: number) => void }) {
  const W = 400;
  const ROW = 66;
  const H = FLOORS * ROW + 20;
  const can = reachable(run);
  const pos = (id: number) => {
    const n = run.map[id];
    const jitter = n.type === 'boss' ? 0 : ((id * 37) % 23) - 11;
    return { x: 50 + n.col * 100 + jitter, y: (FLOORS - n.floor) * ROW + 44 };
  };
  const walked = new Set(run.path.slice(1).map((id, i) => `${run.path[i]}>${id}`));
  const here = run.path.length ? run.map[run.path[run.path.length - 1]] : null;
  const curFloor = here?.floor ?? 0;
  const nextFloor = can.length ? run.map[can[0]].floor : curFloor + 1;
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Centre the rooms you can enter now. Floor 1 is at the bottom.
    const box = wrap.current;
    const svg = box?.querySelector('svg');
    if (!box || !svg || !can.length) return;
    const y = Math.max(...can.map((id) => pos(id).y));
    box.scrollTop = (y / H) * svg.getBoundingClientRect().height - box.clientHeight / 2;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section className="ld-panel ld-map-panel">
      <div className="ld-map-head">
        <h3>Choose your path</h3>
        <p className="ld-muted">{run.path.length ? 'Pick one of the glowing spots to go deeper.' : 'Pick a spot on the first floor to begin.'}</p>
      </div>
      <div className="ld-map" ref={wrap}>
        <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Sewer map">
          {Array.from({ length: FLOORS }, (_, i) => i + 1).map((f) => {
            const y = (FLOORS - f) * ROW + 44;
            return (
              <g key={`floor-${f}`} className={`ld-floor-guide${f === curFloor ? ' here' : ''}`} aria-hidden="true">
                <line x1={26} y1={y} x2={374} y2={y} />
                <text x={396} y={y + 4} textAnchor="end">
                  F{String(f).padStart(2, '0')}
                </text>
              </g>
            );
          })}
          {run.map.flatMap((n) =>
            n.next.map((m) => {
              const a = pos(n.id);
              const b = pos(m);
              const done = walked.has(`${n.id}>${m}`);
              return <line key={`${n.id}-${m}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={done ? 'ld-edge done' : 'ld-edge'} />;
            }),
          )}
          {run.map.map((n) => {
            const p = pos(n.id);
            const visited = run.path.includes(n.id);
            const open = can.includes(n.id);
            const isHere = here?.id === n.id;
            const far = !visited && !open && n.floor > nextFloor;
            const r = n.type === 'boss' ? 26 : 19;
            const label = `${NODE_NAMES[n.type]}, floor ${n.floor}${visited ? ', visited' : open ? ', open' : ''}`;
            return (
              <g
                key={n.id}
                className={`ld-node t-${n.type}${visited ? ' visited' : ''}${open ? ' can' : ''}${isHere ? ' ld-here' : ''}${far ? ' ld-far' : ''}`}
                transform={`translate(${p.x} ${p.y})`}
                role={open ? 'button' : 'img'}
                tabIndex={open ? 0 : undefined}
                aria-label={label}
                onClick={open ? () => onEnter(n.id) : undefined}
                onKeyDown={open ? (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onEnter(n.id)) : undefined}
              >
                <title>{NODE_NAMES[n.type]}</title>
                {open && <circle r={r + 7} className="ld-halo" />}
                <circle r={r} className="ld-dot" />
                <g transform={`translate(${-r * 0.55} ${-r * 0.55}) scale(${(r * 1.1) / 24})`}>
                  <path d={iconPath(n.type)} className="ld-glyph" />
                </g>
                {isHere && (
                  <g className="ld-where" aria-hidden="true">
                    <circle cx={r * 0.72} cy={-r * 0.72} r={12} className="ld-where-bg" />
                    <image href={beruArt} x={r * 0.72 - 10} y={-r * 0.72 - 10} width={20} height={20} preserveAspectRatio="xMidYMid meet" />
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <div className="ld-legend">
        {Object.entries(NODE_NAMES).map(([k, v]) => (
          <span key={k} className={`t-${k}`}>
            <Icon name={k} size={16} /> {k === 'boss' ? 'Boss' : v}
          </span>
        ))}
      </div>
    </section>
  );
}

/* ---------- battle ---------- */

/** What the picked hand will do, drawn like an enemy intent. */
function ScoreIntent({ s }: { s: Score }) {
  const parts: ReactElement[] = [];
  const plain = s.dmg - s.pierce;
  if (plain > 0) parts.push(<span key="a" className="hit"><Icon name="atk" size={15} />{plain}</span>);
  if (s.pierce > 0) parts.push(<span key="p" className="pierce"><Icon name="pierce" size={15} />{s.pierce}</span>);
  if (s.block > 0) parts.push(<span key="b" className="blk"><Icon name="blk" size={15} />{s.block}</span>);
  if (s.heal > 0) parts.push(<span key="h" className="heal"><Icon name="heal" size={15} />{s.heal}</span>);
  if (s.bleed > 0) parts.push(<span key="l" className="hit"><Icon name="bleed" size={15} />{s.bleed}</span>);
  if (s.gold > 0) parts.push(<span key="g" className="buf"><Icon name="gold" size={15} />{s.gold}</span>);
  return <>{parts}</>;
}

function describeScore(s: Score) {
  const out: string[] = [];
  if (s.dmg - s.pierce > 0) out.push(`${s.dmg - s.pierce} damage`);
  if (s.pierce > 0) out.push(`${s.pierce} piercing damage that ignores block`);
  if (s.block > 0) out.push(`${s.block} block`);
  if (s.heal > 0) out.push(`heal ${s.heal}`);
  if (s.bleed > 0) out.push(`${s.bleed} bleed`);
  if (s.gold > 0) out.push(`${s.gold} gold`);
  return `This hand: ${out.join(', ') || 'nothing'}.`;
}

function IntentView({ m, str }: { m: Intent; str: number }) {
  const parts: ReactElement[] = [];
  if (m.atk) {
    const per = m.atk + str;
    parts.push(
      <span key="a" className="hit">
        <Icon name="atk" size={15} />
        {per}
        {(m.hits ?? 1) > 1 ? `×${m.hits}` : ''}
      </span>,
    );
  }
  if (m.blk) parts.push(<span key="b" className="blk"><Icon name="blk" size={15} />{m.blk}</span>);
  if (m.str) parts.push(<span key="s" className="buf"><Icon name="str" size={15} />+{m.str}</span>);
  if (m.heal) parts.push(<span key="h" className="heal"><Icon name="heal" size={15} />{m.heal}</span>);
  if (m.pierce) parts.push(<span key="p" className="hit" title="Ignores your block"><Icon name="fang" size={15} />{m.pierce}</span>);
  if (m.shred) parts.push(<span key="x" className="deb" title="Removes your block first"><Icon name="shred" size={15} />Shred</span>);
  if (m.weak) parts.push(<span key="w" className="deb"><Icon name="weak" size={15} />Weak</span>);
  if (m.frail) parts.push(<span key="f" className="deb"><Icon name="frail" size={15} />Frail</span>);
  if (m.dim) parts.push(<span key="d" className="deb"><Icon name="dim" size={15} />Dim</span>);
  if (m.steal) parts.push(<span key="g" className="deb" title="Steals your gold"><Icon name="steal" size={15} />{m.steal}</span>);
  if (m.spikes) parts.push(<span key="k" className="buf" title="You take this much each time you play a hand"><Icon name="spikes" size={15} />+{m.spikes}</span>);
  if (m.leech) parts.push(<span key="l" className="heal" title="Heals for the damage that gets through"><Icon name="leech" size={15} />Leech</span>);
  return <>{parts}</>;
}

/** What a status does, for the info cards. */
const STATUS_TEXT: Record<string, string> = {
  block: 'Soaks up incoming damage. Yours lasts until your next turn; an enemy’s lasts until its next move.',
  strength: 'Adds this much damage to every hit, for the rest of the fight. It stacks.',
  bleed: 'Takes this much damage at the start of its turn, then bleed drops by 1.',
  weak: 'Your hands score ×0.75 for this many more turns.',
  frail: 'Your Shields give 25% less block for this many more turns.',
  dim: 'Your eyes are dusty: you hold 1 fewer card next turn.',
  spikes: 'You take this much damage every time you play a hand. Block soaks it. Lasts the whole fight.',
  stolen: 'Gold it took from you. Beat it to get it all back.',
};

function describeIntent(m: Intent, str: number) {
  const t = describeMove(m, str);
  return `Next: ${t.charAt(0).toLowerCase()}${t.slice(1)}.`;
}

function describeMove(m: Intent, str: number) {
  const out: string[] = [];
  if (m.atk) out.push(`attack for ${m.atk + str}${(m.hits ?? 1) > 1 ? ` ${m.hits} times` : ''}`);
  if (m.blk) out.push(`gain ${m.blk} block`);
  if (m.str) out.push(`gain ${m.str} strength`);
  if (m.heal) out.push(`heal ${m.heal}`);
  if (m.shred) out.push('shred all your block');
  if (m.pierce) out.push(`deal ${m.pierce} that ignores your block`);
  if (m.weak) out.push(`make you weak for ${m.weak} turns (score ×0.75)`);
  if (m.frail) out.push(`make you frail for ${m.frail} turns (25% less block)`);
  if (m.dim) out.push('dim your sight (draw 1 fewer card)');
  if (m.steal) out.push(`steal up to ${m.steal} gold (you get it back if you win)`);
  if (m.spikes) out.push(`grow ${m.spikes} spikes (you take ${m.spikes} more each time you play a hand)`);
  if (m.leech) out.push('heal for the damage that gets through your block');
  const text = out.join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function StatusList({ items }: { items: Effect[] }) {
  if (!items.length) return <p className="ld-muted">No effects right now.</p>;
  return (
    <ul className="ld-status-list">
      {items.map((it) => (
        <li key={it.key}>
          <span className={`ld-status-tag ${it.cls}`}>
            <Icon name={it.icon} size={15} />
            {it.label} {it.value}
          </span>
          <span className="ld-muted">{STATUS_TEXT[it.key]}</span>
        </li>
      ))}
    </ul>
  );
}

type Effect = { key: string; label: string; value: string | number; cls: string; icon: string };

function enemyEffects(run: Run) {
  const e = run.battle!.enemy;
  return [
    e.blk > 0 && { key: 'block', label: 'Block', value: e.blk, cls: 'blk', icon: 'blk' },
    e.str > 0 && { key: 'strength', label: 'Strength', value: e.str, cls: 'buf', icon: 'str' },
    e.bleed > 0 && { key: 'bleed', label: 'Bleed', value: e.bleed, cls: 'hit', icon: 'bleed' },
    (e.spikes ?? 0) > 0 && { key: 'spikes', label: 'Spikes', value: e.spikes!, cls: 'buf', icon: 'spikes' },
    (e.stolen ?? 0) > 0 && { key: 'stolen', label: 'Stolen gold', value: e.stolen!, cls: 'deb', icon: 'steal' },
  ].filter(Boolean) as Effect[];
}

function playerEffects(run: Run) {
  const b = run.battle!;
  return [
    b.blk > 0 && { key: 'block', label: 'Block', value: b.blk, cls: 'blk', icon: 'blk' },
    b.weak > 0 && { key: 'weak', label: 'Weak', value: b.weak, cls: 'deb', icon: 'weak' },
    (b.frail ?? 0) > 0 && { key: 'frail', label: 'Frail', value: b.frail!, cls: 'deb', icon: 'frail' },
    b.dim > 0 && { key: 'dim', label: 'Dim', value: '', cls: 'deb', icon: 'dim' },
  ].filter(Boolean) as Effect[];
}

function EnemyInfo({ run }: { run: Run }) {
  const e = run.battle!.enemy;
  const def = enemyById(e.id);
  const next = e.step % def.moves.length;
  const effects = enemyEffects(run);
  return (
    <>
      <p className="ld-muted">{def.text.replace(/^(Elite|Boss)\. /, '')}</p>
      <h4 className="ld-info-h">Effects</h4>
      <StatusList items={effects} />
      <h4 className="ld-info-h">Moves, in order</h4>
      <ol className="ld-moves">
        {def.moves.map((m, i) => (
          <li key={i} className={i === next ? 'next' : ''}>
            <span className="ld-move-badge">
              <IntentView m={m} str={e.str} />
            </span>
            <span>
              {describeMove(m, e.str)}.{i === next && <b className="ld-next-tag"> Next</b>}
            </span>
          </li>
        ))}
      </ol>
      <p className="ld-note">After the last move it starts again from the top. Attack numbers include its current strength.</p>
    </>
  );
}

function PlayerInfo({ run }: { run: Run }) {
  const b = run.battle!;
  const effects = playerEffects(run);
  return (
    <>
      <p className="ld-muted">
        {run.hp} of {run.max} HP. You hold {handSize(run)} cards and get {b.plays} plays and {b.discs} discards left this turn.
      </p>
      <h4 className="ld-info-h">Effects</h4>
      <StatusList items={effects} />
    </>
  );
}

function Floats({ list, target }: { list: Float[]; target: Fx['target'] }) {
  return (
    <>
      {list
        .filter((f) => f.target === target)
        .map((f, i) => (
          <span key={f.key} className={`ld-float ${f.kind}`} style={{ marginTop: i * 26 }}>
            {f.text}
          </span>
        ))}
    </>
  );
}

function Bar({ hp, max }: { hp: number; max: number }) {
  const [lag, setLag] = useState(hp);
  useEffect(() => {
    if (hp >= lag) {
      setLag(hp);
      return;
    }
    const t = setTimeout(() => setLag(hp), 420);
    return () => clearTimeout(t);
  }, [hp, lag]);
  const low = hp / max <= 0.3;
  return (
    <div className={`ld-hp${low ? ' low' : ''}`} role="meter" aria-valuenow={hp} aria-valuemin={0} aria-valuemax={max} aria-label="Health">
      <i className="ld-hp-lag" style={{ width: `${(100 * lag) / max}%` }} />
      <i className="ld-hp-fill" style={{ width: `${(100 * hp) / max}%` }} />
    </div>
  );
}

function BattleView(props: {
  run: Run;
  sel: number[];
  setSel: (s: number[]) => void;
  floats: Float[];
  bySuit: boolean;
  setBySuit: (b: boolean) => void;
  dying: boolean;
  showSide: boolean;
  setShowSide: (b: boolean) => void;
  onPlay: () => void;
  onDiscard: () => void;
  onEnd: () => void;
}) {
  const { run, sel, setSel, floats, bySuit, setBySuit, dying, showSide, setShowSide, onPlay, onDiscard, onEnd } = props;
  const b = run.battle!;
  const e = b.enemy;
  const def = enemyById(e.id);
  const intent = intentOf(run);
  const chosen = b.hand.filter((c) => sel.includes(c.id));
  const score = useMemo(() => scoreHand(run, chosen), [run, sel]); // eslint-disable-line react-hooks/exhaustive-deps
  const scoring = new Set(score?.scoring ?? []);
  const hand = [...b.hand].sort((a, c) => (bySuit ? a.s.localeCompare(c.s) || a.r - c.r : a.r - c.r || a.s.localeCompare(c.s)));
  const busy = b.plays === 0 || dying;
  const prevHp = useRef({ p: run.hp, e: e.hp });
  const [shake, setShake] = useState<'p' | 'e' | null>(null);
  const [lunge, setLunge] = useState<'p' | 'e' | null>(null);
  const [played, setPlayed] = useState<{ card: Card; key: number }[]>([]);
  const playedKey = useRef(0);
  const wide = useMedia('(min-width: 1000px) and (orientation: landscape)');
  const [tab, setTab] = useState<Tab>('score');
  const [sheet, setSheet] = useState(false);
  const openInfo = (t: Tab) => {
    // Beside the fight, the same button closes the details again.
    if (wide) setShowSide(!(showSide && tab === t));
    else setSheet(true);
    setTab(t);
  };
  useEffect(() => {
    let hit: 'p' | 'e' | null = null;
    if (e.hp < prevHp.current.e) hit = 'e';
    else if (run.hp < prevHp.current.p) {
      hit = 'p';
      setLunge('e');
    }
    prevHp.current = { p: run.hp, e: e.hp };
    if (!hit) return;
    setShake(hit);
    const t = setTimeout(() => {
      setShake(null);
      setLunge((w) => (w === 'e' ? null : w));
    }, 420);
    return () => clearTimeout(t);
  }, [run.hp, e.hp]);

  const toggle = (id: number) => {
    if (busy) return;
    if (sel.includes(id)) setSel(sel.filter((x) => x !== id));
    else if (sel.length < 5) setSel([...sel, id]);
  };

  const playNow = () => {
    if (!score || !b.plays || busy) return;
    const shown = chosen.map((c) => ({ card: c, key: playedKey.current++ }));
    setPlayed(shown);
    setLunge('p');
    window.setTimeout(() => setLunge((w) => (w === 'p' ? null : w)), 420);
    window.setTimeout(() => setPlayed((list) => list.filter((x) => !shown.includes(x))), 700);
    onPlay();
  };

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const t = ev.target as HTMLElement;
      if (t.closest('input, textarea, select, dialog')) return;
      if (ev.key === 'Enter' && sel.length && b.plays && !t.closest('button')) playNow();
      else if (ev.key.toLowerCase() === 'd' && sel.length && b.discs) onDiscard();
      else if (ev.key.toLowerCase() === 'e' && !busy) onEnd();
      else if (ev.key === 'Escape' && wide && showSide) setShowSide(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // The hand as a fan: one row in landscape (--k counts from its middle), two overlapping
  // rows in portrait (--row, and --kr from that row's middle), so every card stays easy to tap.
  const dimSlots = Math.min(Math.max(0, handSize(run) - hand.length), b.dimmed ?? 0);
  const held = hand.length + dimSlots;
  const half = Math.ceil(held / 2);
  const place = (i: number) => {
    const row = i < half ? 0 : 1;
    const inRow = row ? held - half : half;
    return { '--i': i, '--k': i - (held - 1) / 2, '--row': row, '--kr': i - row * half - (inRow - 1) / 2 } as CSSProperties;
  };
  const side = wide && showSide;

  return (
    <div className={`ld-fight${side ? ' ld-with-side' : ''}`}>
      <div className="ld-sewer" aria-hidden="true" />

      <section className="ld-board" aria-live="polite">
        <div className="ld-hand-name">{score ? score.name : 'Pick cards'}</div>
        {score && (
          <>
            <div className="ld-total" key={score.total} style={{ '--len': Math.max(2, String(score.total).length) } as CSSProperties}>
              {score.total}
            </div>
            <div className="ld-calc">
              {score.base} × {fmtMult(score)}
            </div>
          </>
        )}
        <button
          type="button"
          className="ld-board-more"
          onClick={() => openInfo('score')}
          aria-label={score ? `${describeScore(score)} Show how the score adds up.` : 'Poker hands, suits and how scoring works'}
          title={score ? describeScore(score) : undefined}
        >
          {score ? <ScoreIntent s={score} /> : 'Poker hands'}
          <Icon name="info" size={16} />
        </button>
      </section>

      <div className={`ld-ent ld-player${shake === 'p' ? ' shake' : ''}${lunge === 'p' ? ' ld-lunge' : ''}${b.blk > 0 ? ' has-block' : ''}`} style={fighterBox('beru')}>
        <button type="button" className="ld-ent-btn" onClick={() => openInfo('you')} aria-label="Beru the sun bear: show your effects">
          <Fighter id="beru" label="Beru the sun bear" />
        </button>
        <Plate name="Beru" hp={run.hp} max={run.max} effects={playerEffects(run)} onOpen={() => openInfo('you')} />
        <Floats list={floats} target="player" />
      </div>

      <div
        className={`ld-ent ld-enemy ld-${def.tier}${shake === 'e' ? ' shake' : ''}${lunge === 'e' ? ' ld-lunge' : ''}${e.blk > 0 ? ' has-block' : ''}${dying ? ' ld-dying' : ''}`}
        style={fighterBox(e.id)}
      >
        <button type="button" className="ld-ent-btn" onClick={() => openInfo('enemy')} aria-label={`${def.name}: show its moves and effects`}>
          <Fighter id={e.id} label={def.name} />
        </button>
        <button type="button" className="ld-intent" onClick={() => openInfo('enemy')} title={describeIntent(intent, e.str)} aria-label={`${describeIntent(intent, e.str)} Show all its moves.`}>
          <IntentView m={intent} str={e.str} />
        </button>
        <Plate name={def.name} hp={e.hp} max={e.max} effects={enemyEffects(run)} onOpen={() => openInfo('enemy')} />
        <Floats list={floats} target="enemy" />
      </div>

      <div className="ld-dock">
        <div className="ld-hand">
          {hand.map((c, i) => (
            <FightCard key={c.id} card={c} selected={sel.includes(c.id)} scoring={scoring.has(c.id)} style={place(i)} onClick={() => toggle(c.id)} />
          ))}
          {Array.from({ length: dimSlots }, (_, i) => (
            <span key={`e${i}`} className="ld-slot" style={place(hand.length + i)} title="Dimmed: one fewer card this turn" role="img" aria-label="Dimmed: one fewer card this turn">
              <Icon name="dim" size={18} />
              <span>Dim</span>
            </span>
          ))}
        </div>

        <div className="ld-actions">
          <button type="button" className="ld-act ld-act-sort" onClick={() => setBySuit(!bySuit)} aria-label={`Sort by ${bySuit ? 'rank' : 'suit'}`} title={`Sort by ${bySuit ? 'rank' : 'suit'}`}>
            <Icon name="sort" size={22} />
          </button>
          <button type="button" className="ld-act ld-act-end" disabled={busy} onClick={onEnd}>
            End turn
          </button>
          <button type="button" className="ld-act ld-act-play" data-sfx="off" disabled={!score || !b.plays || dying} onClick={playNow}>
            Play hand<small>{b.plays} left</small>
          </button>
          <button type="button" className="ld-act ld-act-discard" data-sfx="off" disabled={!sel.length || !b.discs || busy} onClick={onDiscard}>
            Discard<small>{b.discs} left</small>
          </button>
        </div>
      </div>

      {side && (
        <aside className="ld-panel ld-side" aria-label="Details">
          <button type="button" className="ld-icon-btn ld-side-x" onClick={() => setShowSide(false)} aria-label="Close details">
            <Icon name="close" size={18} />
          </button>
          <InfoTabs run={run} score={score} tab={tab} setTab={setTab} />
        </aside>
      )}
      {!wide && sheet && (
        <Sheet title="Details" onClose={() => setSheet(false)}>
          <InfoTabs run={run} score={score} tab={tab} setTab={setTab} />
        </Sheet>
      )}
      {played.length > 0 && (
        <div className="ld-played" aria-hidden="true">
          {played.map((p, i) => (
            <span key={p.key} className="ld-ghost" style={{ '--i': i, '--off': i - (played.length - 1) / 2 } as CSSProperties}>
              <FightCard card={p.card} />
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/** Name, health and effects on the ground under a fighter. */
function Plate({ name, hp, max, effects, onOpen }: { name: string; hp: number; max: number; effects: Effect[]; onOpen: () => void }) {
  return (
    <div className="ld-plate">
      <div className="ld-plate-row" style={{ '--len': name.length, '--hp-len': `${hp}/${max}`.length } as CSSProperties}>
        <span className="ld-name">{name}</span>
        <span>
          {hp}/{max}
        </span>
      </div>
      <Bar hp={hp} max={max} />
      {effects.length > 0 && (
        <button type="button" className="ld-fx" onClick={onOpen} aria-label={`${name}: ${effects.map((x) => `${x.label} ${x.value}`.trim()).join(', ')}. Show what they do.`}>
          {effects.map((x) => (
            <span key={x.key} className={x.cls} title={`${x.label}: ${STATUS_TEXT[x.key]}`}>
              <Icon name={x.icon} size={14} />
              {x.value}
            </span>
          ))}
        </button>
      )}
    </div>
  );
}

type Tab = 'score' | 'enemy' | 'you' | 'log';
const TABS: [Tab, string][] = [
  ['score', 'Score'],
  ['enemy', 'Enemy'],
  ['you', 'You'],
  ['log', 'Log'],
];

/** The details that used to sit under the fight: score breakdown, hands, suits, enemy moves, your effects and the log. */
function InfoTabs({ run, score, tab, setTab }: { run: Run; score: Score | null; tab: Tab; setTab: (t: Tab) => void }) {
  const def = enemyById(run.battle!.enemy.id);
  return (
    <>
      <div className="ld-tabs" role="tablist">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" className="ld-tab" aria-selected={tab === id} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="ld-tabpanel">
        {tab === 'score' && (
          <>
            {score ? <Breakdown s={score} /> : <p className="ld-note">Pick cards to see how their score adds up.</p>}
            <table className="ld-table">
              <thead>
                <tr>
                  <th>Hand</th>
                  <th>Base × Mult</th>
                </tr>
              </thead>
              <tbody>
                {HANDS.map(([n, hb, hm]) => (
                  <tr key={n} className={score?.name === n ? 'hit' : ''}>
                    <td>{n}</td>
                    <td>
                      {hb} × {hm}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="ld-note">Base = the hand’s base + the ranks of the cards that make the hand. Multiplier = the hand’s multiplier + 1 for each Blade among them. Score = base × multiplier. Each scoring Shield takes its share of the score and turns half of it into block; the rest is damage, and Rune shares ignore the enemy’s block.</p>
            <div className="ld-suits ld-gap">
              {SUITS.map((s) => (
                <div key={s.id} className={`s-${s.id}`}>
                  <Icon name={s.id} size={20} />
                  <span>
                    <b>{s.name}</b>
                    <br />
                    <span className="ld-muted">{s.text}</span>
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
        {tab === 'enemy' && (
          <>
            <div className="ld-info-head">
              <span className="ld-info-avatar">
                <EnemySprite id={def.id} name={def.name} />
              </span>
              <h4 className="ld-info-title">{def.name}</h4>
            </div>
            <EnemyInfo run={run} />
          </>
        )}
        {tab === 'you' && (
          <>
            <div className="ld-info-head">
              <span className="ld-info-avatar">
                <PlayerSprite />
              </span>
              <h4 className="ld-info-title">Beru</h4>
            </div>
            <PlayerInfo run={run} />
          </>
        )}
        {tab === 'log' && <FightLog entries={run.log} />}
      </div>
    </>
  );
}

const LOG_ICON: Record<LogEntry['kind'], string> = { play: 'deck', enemy: 'elite', info: 'info', win: 'crown', lose: 'heart', pop: 'drop' };

/** The fight log, newest first, grouped by turn. Each line shows what happened and its numbers as chips. */
function FightLog({ entries }: { entries: (string | LogEntry)[] }) {
  const list = entries.map((e): LogEntry => (typeof e === 'string' ? { kind: 'info', text: e } : e));
  if (!list.length) return <p className="ld-muted">Nothing has happened yet.</p>;
  const groups: { turn?: number; items: LogEntry[] }[] = [];
  for (const e of list) {
    const last = groups[groups.length - 1];
    if (last && last.turn === e.turn) last.items.push(e);
    else groups.push({ turn: e.turn, items: [e] });
  }
  return (
    <div className="ld-log">
      {groups.map((g, gi) => (
        <section key={gi} className="ld-log-group">
          {g.turn ? <h5 className="ld-log-turn mono">Turn {g.turn}</h5> : gi > 0 && <hr className="ld-log-sep" />}
          <ul>
            {g.items.map((e, i) => (
              <li key={i} className={`ld-log-row k-${e.kind}`}>
                <span className="ld-log-ico">
                  <Icon name={LOG_ICON[e.kind]} size={15} />
                </span>
                <span className="ld-log-text">
                  <b>{e.text}</b>
                  {e.sub && <small className="mono">{e.sub}</small>}
                </span>
                <span className="ld-log-chips">
                  {e.dmg ? <span className="hit"><Icon name="atk" size={13} />{e.dmg}</span> : null}
                  {e.blk ? <span className="blk"><Icon name="blk" size={13} />{e.blk}</span> : null}
                  {e.heal ? <span className="heal"><Icon name="heal" size={13} />{e.heal}</span> : null}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function useMedia(q: string) {
  const [m, setM] = useState(() => typeof matchMedia !== 'undefined' && matchMedia(q).matches);
  useEffect(() => {
    const mq = matchMedia(q);
    const on = () => setM(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [q]);
  return m;
}

/** A bottom sheet for phones. Close it with the X, a tap outside, Escape, or by
 *  swiping down: on the handle at any time, or on the content once it is scrolled to the top. */
function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    let y0: number | null = null;
    let dy = 0;
    let t0 = 0;
    let armed = false;
    const start = (y: number, fromGrab: boolean) => {
      y0 = y;
      dy = 0;
      t0 = Date.now();
      armed = fromGrab || d.scrollTop <= 0;
    };
    const move = (y: number, ev: Event) => {
      if (y0 == null) return;
      const dist = y - y0;
      if (!armed) {
        // Scrolled down: let it scroll, and start dragging once it reaches the top.
        if (d.scrollTop <= 0 && dist > 0) {
          armed = true;
          y0 = y;
        }
        return;
      }
      if (dist <= 0 && !dy) {
        armed = d.scrollTop <= 0;
        return;
      }
      dy = Math.max(0, dist);
      if (ev.cancelable) ev.preventDefault();
      d.classList.add('drag');
      d.style.transform = `translateY(${dy}px)`;
    };
    const end = () => {
      if (y0 == null) return;
      const v = dy / Math.max(1, Date.now() - t0);
      d.classList.remove('drag');
      d.style.transform = '';
      if (dy > 110 || (dy > 30 && v > 0.5)) close.current();
      y0 = null;
      dy = 0;
      armed = false;
    };
    const ts = (ev: TouchEvent) => start(ev.touches[0].clientY, !!(ev.target as HTMLElement).closest('.ld-grab'));
    const tm = (ev: TouchEvent) => move(ev.touches[0].clientY, ev);
    d.addEventListener('touchstart', ts, { passive: true });
    d.addEventListener('touchmove', tm, { passive: false });
    d.addEventListener('touchend', end);
    d.addEventListener('touchcancel', end);
    const g = d.querySelector<HTMLElement>('.ld-grab')!;
    const pd = (ev: PointerEvent) => {
      if (ev.pointerType === 'touch') return;
      g.setPointerCapture(ev.pointerId);
      start(ev.clientY, true);
    };
    const pm = (ev: PointerEvent) => ev.pointerType !== 'touch' && move(ev.clientY, ev);
    const pu = (ev: PointerEvent) => ev.pointerType !== 'touch' && end();
    g.addEventListener('pointerdown', pd);
    g.addEventListener('pointermove', pm);
    g.addEventListener('pointerup', pu);
    return () => {
      d.removeEventListener('touchstart', ts);
      d.removeEventListener('touchmove', tm);
      d.removeEventListener('touchend', end);
      d.removeEventListener('touchcancel', end);
      g.removeEventListener('pointerdown', pd);
      g.removeEventListener('pointermove', pm);
      g.removeEventListener('pointerup', pu);
    };
  }, []);
  return (
    <dialog ref={ref} className="ld-sheet" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-label={title}>
      <div className="ld-sheet-body">
        <div className="ld-grab" aria-hidden="true" />
        <div className="ld-modal-head">
          <h3>{title}</h3>
          <button type="button" className="ld-icon-btn ld-x" onClick={onClose} aria-label="Close">
            <Icon name="close" size={18} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

function sumLine(parts: Part[]) {
  return parts.map((p, i) => `${i ? ' + ' : ''}${p.v}${p.label ? ` ${p.label}` : ''}`).join('');
}

/** Shows how the base, multiplier and total were built, e.g. "4 Pair + 8 + 8 = 20". */
function Breakdown({ s }: { s: Score }) {
  return (
    <dl className="ld-break">
      <div>
        <dt>Base</dt>
        <dd>
          {sumLine(s.baseParts)} = <b>{s.base}</b>
        </dd>
      </div>
      <div>
        <dt>Multiplier</dt>
        <dd>
          {sumLine(s.multParts)} = <b>{s.mult}</b>
        </dd>
      </div>
      {s.timesParts.length > 0 && (
        <div>
          <dt>Then</dt>
          <dd>{s.timesParts.map((p) => `×${p.v} ${p.label}`).join(', ')}</dd>
        </div>
      )}
      <div>
        <dt>Score</dt>
        <dd>
          {s.base} × {fmtMult(s)} = <b>{s.total}</b>
        </dd>
      </div>
      <div>
        <dt>Split</dt>
        <dd>
          {s.shields === 0 ? (
            <>
              no Shields, so all {s.total} is <b className="hit">damage</b>
            </>
          ) : s.shields === s.cards ? (
            <>
              all Shields: half of {s.total} is <b className="blk">{s.block} block</b>
            </>
          ) : (
            <>
              {s.shields} of {s.cards} cards are Shields: half of {s.total} × {s.shields}/{s.cards} = <b className="blk">{s.block} block</b>, the other{' '}
              <b className="hit">{s.dmg} damage</b>
            </>
          )}
        </dd>
      </div>
      {s.pierce > 0 && (
        <div>
          <dt>Pierce</dt>
          <dd>
            {s.runes} of {s.cards} cards are Runes: {s.total} × {s.runes}/{s.cards} = <b className="hit">{s.pierce} damage</b> ignores the enemy’s block
          </dd>
        </div>
      )}
      {s.heal > 0 && (
        <div>
          <dt>Heal</dt>
          <dd>
            {s.herbs} Herb{s.herbs > 1 ? 's' : ''} = <b className="heal">+{s.heal} HP</b>
          </dd>
        </div>
      )}
    </dl>
  );
}

/* ---------- cards ---------- */

const cardLabel = (card: Card) => `${card.r} of ${suitName(card.s)}${card.bonus ? `, +${card.bonus}` : ''}${card.mod ? `, ${MODS[card.mod].name}: ${MODS[card.mod].text}` : ''}`;

function CardView({ card, selected, onClick, small, faded }: { card: Card; selected?: boolean; onClick?: () => void; small?: boolean; faded?: boolean }) {
  const label = cardLabel(card);
  const inner = (
    <>
      <span className="ld-cr mono" aria-hidden="true">
        {card.r}
        <Icon name={card.s} size={small ? 8 : 10} />
      </span>
      {card.mod && <span className={`ld-mod m-${card.mod}`}>{MODS[card.mod].name}</span>}
      <span className="ld-rank">{card.r}</span>
      <Icon name={card.s} size={small ? 20 : 26} />
      <span className="ld-sn mono">{suitName(card.s)}</span>
      {card.bonus > 0 && <span className="ld-bonus mono">+{card.bonus}</span>}
    </>
  );
  const cls = `ld-card s-${card.s}${small ? ' small' : ''}${faded ? ' faded' : ''}${card.mod ? ` has-mod m-${card.mod}` : ''}`;
  return onClick ? (
    <button type="button" className={cls} aria-pressed={selected} aria-label={label} title={label} onClick={onClick}>
      {inner}
    </button>
  ) : (
    <div className={cls} title={faded ? `${label} (drawn)` : label} aria-label={faded ? `${label}, drawn` : label} role="img">
      {inner}
    </div>
  );
}

/** A card in a fight: a sheet of felt in the suit's colour with its emblem stitched on. */
function FightCard({ card, selected, scoring, style, onClick }: { card: Card; selected?: boolean; scoring?: boolean; style?: CSSProperties; onClick?: () => void }) {
  const label = cardLabel(card);
  const cls = `ld-fc s-${card.s}${scoring ? ' scoring' : ''}${card.mod ? ` m-${card.mod}` : ''}`;
  const inner = (
    <>
      <span className="ld-fc-rank">
        {card.r}
        <Icon name={card.s} size={18} />
      </span>
      {(card.mod || card.bonus > 0) && (
        <span className="ld-fc-marks">
          {card.mod && <span className="ld-fc-mod">{MODS[card.mod].name}</span>}
          {card.bonus > 0 && <span className="ld-fc-bonus">+{card.bonus}</span>}
        </span>
      )}
    </>
  );
  return onClick ? (
    <button type="button" className={cls} style={style} aria-pressed={selected} aria-label={label} title={label} onClick={onClick}>
      {inner}
    </button>
  ) : (
    <div className={cls} style={style} role="img" aria-label={label}>
      {inner}
    </div>
  );
}

function DeckGrid({ cards, onPick, drawn }: { cards: Card[]; onPick?: (id: number) => void; drawn?: Set<number> }) {
  const sorted = [...cards].sort((a, b) => a.s.localeCompare(b.s) || a.r - b.r);
  const mods = cards.filter((c) => c.mod);
  return (
    <>
      <div className="ld-deck">
        {sorted.map((c) => (
          <CardView key={c.id} card={c} small faded={drawn?.has(c.id)} onClick={onPick ? () => onPick(c.id) : undefined} />
        ))}
      </div>
      {!onPick && mods.length > 0 && (
        <ul className="ld-modlist">
          {[...new Set(mods.map((c) => c.mod!))].map((m) => (
            <li key={m}>
              <b>{MODS[m].name}:</b> {MODS[m].text}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/* ---------- gallery ---------- */

const HAND_HOW: Record<string, string> = {
  'Straight flush': '5 ranks in a row, all one suit.',
  'Four of a kind': '4 cards of the same rank.',
  'Full house': 'Three of a kind plus a pair.',
  Flush: '5 cards of one suit.',
  Straight: '5 ranks in a row.',
  'Three of a kind': '3 cards of the same rank.',
  'Two pair': 'Two pairs of different ranks.',
  Pair: '2 cards of the same rank.',
  'High card': 'Just your highest card.',
};
const RARITY_ORDER: Rarity[] = ['common', 'uncommon', 'rare'];
const TIER_ORDER: EnemyTier[] = ['easy', 'normal', 'elite', 'boss'];
const TIER_NAME: Record<EnemyTier, string> = { easy: 'Early', normal: 'Deeper', elite: 'Elite', boss: 'Boss' };

type GalTab = 'cards' | 'mods' | 'relics' | 'enemies' | 'hands';
const GAL_TABS: [GalTab, string][] = [
  ['cards', 'Cards'],
  ['mods', 'Enhancements'],
  ['relics', 'Relics'],
  ['enemies', 'Enemies'],
  ['hands', 'Hands'],
];

/** One row of filter chips. */
function Chips<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="ld-gal-chips" role="group" aria-label={label}>
      {options.map(([v, l]) => (
        <button key={v} type="button" className="ld-gal-chip" aria-pressed={value === v} onClick={() => onChange(v)}>
          {l}
        </button>
      ))}
    </div>
  );
}

function SortSelect<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <label className="ld-gal-sort">
      <Icon name="sort" size={15} />
      <select aria-label="Sort by" value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Every card, enhancement, relic, enemy and hand in the game, with filters. */
function Gallery({ run, stats, onClose }: { run: Run | null; stats: Stats; onClose: () => void }) {
  const [tab, setTab] = useState<GalTab>('cards');
  const [q, setQ] = useState('');
  const [suit, setSuit] = useState<'all' | Suit>('all');
  const [cardSort, setCardSort] = useState<'suit' | 'rank-up' | 'rank-down'>('suit');
  const [modSort, setModSort] = useState<'game' | 'az'>('game');
  const [rarity, setRarity] = useState<'all' | 'owned' | Rarity>('all');
  const [relicSort, setRelicSort] = useState<'rarity' | 'az'>('rarity');
  const [tier, setTier] = useState<'all' | EnemyTier>('all');
  const [enemySort, setEnemySort] = useState<'depth' | 'hp' | 'az'>('depth');
  const [handSort, setHandSort] = useState<'best' | 'base' | 'mult'>('best');

  const needle = q.trim().toLowerCase();
  const match = (...parts: string[]) => !needle || parts.some((p) => p.toLowerCase().includes(needle));
  const owned = new Set(run?.relics ?? []);

  let body: ReactNode;
  let count = 0;
  if (tab === 'cards') {
    const cards: Card[] = [];
    let id = 0;
    for (const s of SUITS) for (let r = 1; r <= 10; r++) cards.push({ id: id++, s: s.id, r, bonus: 0 });
    const list = cards
      .filter((c) => (suit === 'all' || c.s === suit) && match(`${c.r}`, suitName(c.s), SUITS.find((x) => x.id === c.s)!.text))
      .sort((a, b) => (cardSort === 'suit' ? 0 : cardSort === 'rank-up' ? a.r - b.r : b.r - a.r) || a.s.localeCompare(b.s) || a.r - b.r);
    count = list.length;
    const suits = SUITS.filter((s) => suit === 'all' || s.id === suit);
    body = (
      <>
        <ul className="ld-gal-suits">
          {suits.map((s) => (
            <li key={s.id} className={`s-${s.id}`}>
              <Icon name={s.id} size={18} />
              <span>
                <b>{s.name}.</b> {s.text}
              </span>
            </li>
          ))}
        </ul>
        <div className="ld-deck">
          {list.map((c) => (
            <CardView key={c.id} card={c} small />
          ))}
        </div>
        <p className="ld-note">Every run starts with these 40 cards: ranks 1 to 10 in each suit. Enhancements and sharpening change them as you go.</p>
      </>
    );
  } else if (tab === 'mods') {
    const list = (Object.keys(MODS) as Mod[]).filter((m) => match(MODS[m].name, MODS[m].text));
    if (modSort === 'az') list.sort((a, b) => MODS[a].name.localeCompare(MODS[b].name));
    count = list.length;
    body = (
      <ul className="ld-gal-list">
        {list.map((m, i) => (
          <li key={m} className="ld-gal-item">
            <CardView card={{ id: i, s: SUITS[i % 4].id, r: 7, bonus: 0, mod: m }} small />
            <div>
              <b>{MODS[m].name}</b>
              <p className="ld-muted">{MODS[m].text}</p>
            </div>
          </li>
        ))}
      </ul>
    );
  } else if (tab === 'relics') {
    const list = RELICS.filter((r) => (rarity === 'all' ? true : rarity === 'owned' ? owned.has(r.id) : r.rarity === rarity) && match(r.name, r.text, r.rarity)).sort(
      (a, b) => (relicSort === 'rarity' ? RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity) : 0) || a.name.localeCompare(b.name),
    );
    count = list.length;
    body = list.length ? (
      <div className="ld-relic-list">
        {list.map((r) => (
          <RelicCard key={r.id} id={r.id} locked={!!r.unlock && !goalsDone(stats).has(r.unlock)}>
            {owned.has(r.id) && <span className="ld-gal-owned mono">yours</span>}
          </RelicCard>
        ))}
      </div>
    ) : null;
  } else if (tab === 'enemies') {
    const list = ENEMIES.filter((e) => (tier === 'all' || e.tier === tier) && match(e.name, e.text, TIER_NAME[e.tier])).sort(
      (a, b) => (enemySort === 'depth' ? TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier) : enemySort === 'hp' ? b.hp - a.hp : 0) || a.name.localeCompare(b.name),
    );
    count = list.length;
    body = (
      <ul className="ld-gal-list">
        {list.map((e) => (
          <li key={e.id} className="ld-gal-item ld-gal-enemy">
            <span className="ld-gal-sprite">
              <EnemySprite id={e.id} name={e.name} />
            </span>
            <div>
              <b>{e.name}</b> <span className="ld-rarity mono">{TIER_NAME[e.tier].toLowerCase()}</span>
              <span className="ld-gal-hp mono">
                <Icon name="heart" size={13} />
                {e.hp}
              </span>
              <p className="ld-muted">{e.text.replace(/^(Elite|Boss)\. /, '')}</p>
              <ol className="ld-gal-moves">
                {e.moves.map((m, i) => (
                  <li key={i} className="ld-move-badge" title={describeMove(m, 0)}>
                    <IntentView m={m} str={0} />
                  </li>
                ))}
              </ol>
            </div>
          </li>
        ))}
      </ul>
    );
  } else {
    const list = HANDS.filter(([n]) => match(n, HAND_HOW[n])).sort((a, b) => (handSort === 'base' ? b[1] - a[1] : handSort === 'mult' ? b[2] - a[2] : 0));
    count = list.length;
    body = (
      <table className="ld-table ld-gal-hands">
        <thead>
          <tr>
            <th>Hand</th>
            <th>Base × Mult</th>
          </tr>
        </thead>
        <tbody>
          {list.map(([n, hb, hm]) => (
            <tr key={n}>
              <td>
                <b>{n}</b>
                <span className="ld-muted">{HAND_HOW[n]}</span>
              </td>
              <td className="mono">
                {hb} × {hm}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  }

  return (
    <Modal
      title="Gallery"
      onClose={onClose}
      top={
        <>
      <div className="ld-tabs ld-gal-tabs" role="tablist">
        {GAL_TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" className="ld-tab" aria-selected={tab === id} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="ld-gal-tools">
        <input type="search" className="ld-gal-search" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the gallery" />
        {tab === 'cards' && (
          <SortSelect value={cardSort} onChange={setCardSort} options={[['suit', 'By suit'], ['rank-up', 'Rank, low first'], ['rank-down', 'Rank, high first']]} />
        )}
        {tab === 'mods' && <SortSelect value={modSort} onChange={setModSort} options={[['game', 'Default'], ['az', 'A to Z']]} />}
        {tab === 'relics' && <SortSelect value={relicSort} onChange={setRelicSort} options={[['rarity', 'By rarity'], ['az', 'A to Z']]} />}
        {tab === 'enemies' && <SortSelect value={enemySort} onChange={setEnemySort} options={[['depth', 'By toughness'], ['hp', 'Most HP'], ['az', 'A to Z']]} />}
        {tab === 'hands' && <SortSelect value={handSort} onChange={setHandSort} options={[['best', 'Best first'], ['base', 'Highest base'], ['mult', 'Highest mult']]} />}
      </div>
      {tab === 'cards' && <Chips label="Suit" value={suit} onChange={setSuit} options={[['all', 'All'], ...SUITS.map((s) => [s.id, s.name] as [Suit, string])]} />}
      {tab === 'relics' && (
        <Chips
          label="Rarity"
          value={rarity}
          onChange={setRarity}
          options={[['all', 'All'], ['common', 'Common'], ['uncommon', 'Uncommon'], ['rare', 'Rare'], ...(run ? ([['owned', `Yours ${owned.size}`]] as ['owned', string][]) : [])]}
        />
      )}
      {tab === 'enemies' && <Chips label="Type" value={tier} onChange={setTier} options={[['all', 'All'], ...TIER_ORDER.map((t) => [t, TIER_NAME[t]] as [EnemyTier, string])]} />}
      <p className="ld-gal-count mono" aria-live="polite">
        {count} shown
      </p>
        </>
      }
    >
      <div className="ld-gallery">
      {count ? body : <p className="ld-muted">Nothing matches.</p>}
      </div>
    </Modal>
  );
}

/* ---------- other rooms ---------- */

type Act = (fn: (r: Run) => Fx[] | void) => void;

function RelicCard({ id, locked, children }: { id: string; locked?: boolean; children?: ReactNode }) {
  const r = relicById(id);
  return (
    <div className={`ld-relic-card${locked ? ' ld-locked-item' : ''}`}>
      <span className="ld-relic-icon">
        <Icon name={locked ? 'lock' : r.icon} size={26} />
      </span>
      <div>
        <b>{r.name}</b>
        <span className="ld-rarity mono">{r.rarity}</span>
        <p className="ld-muted">{r.text}</p>
        {locked && r.unlock && (
          <p className="ld-lock-note">
            Locked. Goal: {goalById(r.unlock).text}
          </p>
        )}
      </div>
      {children}
    </div>
  );
}

function RewardView({ run, act }: { run: Run; act: Act }) {
  const rw = run.reward!;
  // The pick stays changeable until you confirm it with the button.
  const [picked, setPicked] = useState<number | null>(null);
  const pickedCard = picked === null ? null : rw.cards[picked];
  return (
    <RoomFrame
      art="reward"
      title={rw.nextDepth ? 'The Rat King runs off' : 'You win!'}
      sub={
        <>
          <span className="ld-gain gold mono">
            <Icon name="gold" size={16} />+{rw.gold} gold
          </span>
          {rw.nextDepth && ` A pipe leads further down: depth ${depthOf(run) + 2} is harder. You nap a little (+30% HP) on the way.`}
        </>
      }
    >
      {rw.relic && (
        <>
          <h4>Relic</h4>
          <RelicCard id={rw.relic}>
            <button type="button" className="ld-btn ld-pri" disabled={rw.relicTaken} onClick={() => act((r) => { takeRelic(r, rw.relic!); r.reward!.relicTaken = true; })}>
              {rw.relicTaken ? 'Taken' : 'Take'}
            </button>
          </RelicCard>
        </>
      )}
      <h4>{rw.cardTaken ? 'Card added to your deck' : 'Pick a card to add to your deck'}</h4>
      <div className="ld-picks">
        {rw.cards.map((c, i) => (
          <div key={c.id} className="ld-pick">
            <CardView card={c} selected={picked === i} onClick={rw.cardTaken ? undefined : () => setPicked(picked === i ? null : i)} />
            {c.mod && <p className="ld-note">{MODS[c.mod].text}</p>}
          </div>
        ))}
      </div>
      <div className="ld-row">
        {rw.cardTaken ? (
          <button type="button" className="ld-btn ld-pri" onClick={() => act(backToMap)}>
            Continue
          </button>
        ) : (
          <>
            <button
              type="button"
              className="ld-btn ld-pri"
              disabled={picked === null}
              onClick={() =>
                act((r) => {
                  takeRewardCard(r, picked!);
                  backToMap(r);
                })
              }
            >
              {picked === null ? 'Pick a card' : `Add the ${pickedCard!.r} of ${suitName(pickedCard!.s)} and continue`}
            </button>
            <button type="button" className="ld-btn" onClick={() => act(backToMap)}>
              Skip the card
            </button>
          </>
        )}
      </div>
    </RoomFrame>
  );
}

function ShopView({ run, act, onRemove }: { run: Run; act: Act; onRemove: () => void }) {
  const s = run.shop!;
  return (
    <RoomFrame art="shop" title="Raccoon Peddler" sprite={<PeddlerSprite />} sub={<>“Shiny things, fresh from the drains. Everything’s for sale.”</>}>
      <h4>Cards</h4>
      <div className="ld-picks">
        {s.items.map((it, i) =>
          it.card ? (
            <div key={i} className={`ld-pick${it.sold ? ' sold' : ''}`}>
              <CardView card={it.card} />
              {it.card.mod && <p className="ld-note">{MODS[it.card.mod].text}</p>}
              <button type="button" className="ld-btn ld-small" disabled={it.sold || run.gold < it.price} onClick={() => act((r) => buy(r, i))}>
                {it.sold ? 'Sold' : `Buy · ${it.price}`}
              </button>
            </div>
          ) : null,
        )}
      </div>
      <h4>Relics</h4>
      <div className="ld-relic-list">
        {s.items.map((it, i) =>
          it.relic ? (
            <RelicCard key={i} id={it.relic}>
              <button type="button" className="ld-btn ld-small" disabled={it.sold || run.gold < it.price} onClick={() => act((r) => buy(r, i))}>
                {it.sold ? 'Sold' : `Buy · ${it.price}`}
              </button>
            </RelicCard>
          ) : null,
        )}
      </div>
      <h4>Services</h4>
      <div className="ld-row">
        <button type="button" className="ld-btn" disabled={s.removeUsed || run.gold < s.removePrice} onClick={onRemove}>
          {s.removeUsed ? 'Card removed' : `Remove a card · ${s.removePrice}`}
        </button>
        <button type="button" className="ld-btn" disabled={s.healUsed || run.gold < s.healPrice || run.hp >= run.max} onClick={() => act(shopHeal)}>
          {s.healUsed ? 'Healed' : `Heal 20 HP · ${s.healPrice}`}
        </button>
        {s.hpUpPrice != null && (
          <button type="button" className="ld-btn" disabled={s.hpUpUsed || run.gold < s.hpUpPrice} onClick={() => act(shopHpUp)}>
            {s.hpUpUsed ? `Max HP +${HP_UP} bought` : `Max HP +${HP_UP} · ${s.hpUpPrice}`}
          </button>
        )}
      </div>
      <div className="ld-row ld-gap">
        <button type="button" className="ld-btn ld-pri" onClick={() => act(backToMap)}>
          Leave
        </button>
      </div>
    </RoomFrame>
  );
}

/** What a room gave or cost: HP and gold chips, cards (with what their enhancement does) and a relic. */
function Outcome({ gains, cards, relic }: { gains?: Gain[]; cards?: Card[]; relic?: string }) {
  const mods = [...new Set((cards ?? []).filter((c) => c.mod).map((c) => c.mod!))];
  if (!gains?.length && !cards?.length && !relic) return null;
  return (
    <div className="ld-outcome">
      {gains && gains.length > 0 && (
        <div className="ld-gains mono">
          {gains.map((g, i) => (
            <span key={i} className={g.kind === 'gold' ? 'ld-gain gold' : g.v > 0 ? 'ld-gain heal' : 'ld-gain hit'}>
              <Icon name={g.kind === 'gold' ? 'gold' : 'heart'} size={16} />
              {g.v > 0 ? '+' : '−'}
              {Math.abs(g.v)}
              {g.kind === 'gold' ? ' gold' : g.kind === 'max' ? ' max HP' : ' HP'}
            </span>
          ))}
        </div>
      )}
      {cards && cards.length > 0 && (
        <div className="ld-outcome-cards">
          {cards.map((c) => (
            <CardView key={c.id} card={c} />
          ))}
        </div>
      )}
      {mods.length > 0 && (
        <ul className="ld-modlist">
          {mods.map((m) => (
            <li key={m}>
              <b>{MODS[m].name}:</b> {MODS[m].text}
            </li>
          ))}
        </ul>
      )}
      {relic && <RelicCard id={relic} />}
    </div>
  );
}

function CampView({ run, act, onSharpen }: { run: Run; act: Act; onSharpen: () => void }) {
  const c = run.camp!;
  return (
    <RoomFrame art="camp" title="Nap spot" sub="A dry, warm corner by a boiler pipe. Choose one.">
      {!c.done ? (
        <div className="ld-choices">
          <button type="button" className="ld-choice" onClick={() => act(rest)} disabled={run.hp >= run.max}>
            <Icon name="camp" size={24} />
            <b>Rest</b>
            <span className="ld-muted">Heal {Math.min(restAmount(run), run.max - run.hp)} HP.</span>
          </button>
          <button type="button" className="ld-choice" onClick={onSharpen}>
            <Icon name="blade" size={24} />
            <b>Sharpen</b>
            <span className="ld-muted">Pick a card. It adds +4 to the base whenever it scores.</span>
          </button>
        </div>
      ) : (
        <>
          <p className="ld-result">{c.done === 'rest' ? 'You curl up for a cosy nap.' : 'Your card is sharper now (+4):'}</p>
          <Outcome gains={c.healed ? [{ kind: 'hp', v: c.healed }] : undefined} cards={c.card ? [c.card] : undefined} />
        </>
      )}
      <div className="ld-row ld-gap">
        <button type="button" className={c.done ? 'ld-btn ld-pri' : 'ld-btn'} onClick={() => act(backToMap)}>
          {c.done ? 'Continue' : 'Move on'}
        </button>
      </div>
    </RoomFrame>
  );
}

function EventView({ run, act }: { run: Run; act: Act }) {
  const ev = run.event!;
  const def = EVENTS.find((e) => e.id === ev.id)!;
  return (
    <RoomFrame art="event" title={def.name} sub={def.text}>
      {!ev.result ? (
        <div className="ld-choices">
          {def.options.map((o, i) => (
            <button type="button" key={i} className="ld-choice" disabled={o.can ? !o.can(run) : false} onClick={() => act((r) => chooseEvent(r, i))}>
              <b>{o.label}</b>
            </button>
          ))}
        </div>
      ) : (
        <>
          <p className="ld-result">{ev.result}</p>
          <Outcome gains={ev.gains} cards={ev.cards} relic={ev.relic} />
          <div className="ld-row ld-gap">
            <button type="button" className="ld-btn ld-pri" onClick={() => act(backToMap)}>
              Continue
            </button>
          </div>
        </>
      )}
    </RoomFrame>
  );
}

function TreasureView({ run, act }: { run: Run; act: Act }) {
  const t = run.treasure!;
  return (
    <RoomFrame art="treasure" title="Honey pot" sub="An old chest, its lock long rusted through.">
      {t.relic ? (
        <RelicCard id={t.relic}>
          <button type="button" className="ld-btn ld-pri" disabled={t.taken} onClick={() => act((r) => { takeRelic(r, t.relic!); r.treasure!.taken = true; })}>
            {t.taken ? 'Taken' : 'Take'}
          </button>
        </RelicCard>
      ) : (
        <p>It is empty.</p>
      )}
      <div className="ld-row ld-gap">
        <button type="button" className={t.taken ? 'ld-btn ld-pri' : 'ld-btn'} onClick={() => act(backToMap)}>
          Continue
        </button>
      </div>
    </RoomFrame>
  );
}

/* ---------- run setup and goals ---------- */

/** Pick a backpack and a spice level before a run. Shown once anything is unlocked. */
function RunSetup({ mode, stats, replaces, onStart, onClose }: { mode: Mode; stats: Stats; replaces: boolean; onStart: (mode: Mode, spice: number, pack: string) => void; onClose: () => void }) {
  const top = spiceUnlocked(stats);
  const [spice, setSpice] = useState(() => Math.min(stats.last?.spice ?? top, top));
  const [pack, setPack] = useState(() => (stats.last && backpackOpen(stats, stats.last.pack) ? stats.last.pack : 'classic'));
  return (
    <Modal title={mode === 'endless' ? 'New endless run' : 'New run'} onClose={onClose}>
      <h4 className="ld-setup-h">Backpack</h4>
      <div className="ld-packs" role="radiogroup" aria-label="Backpack">
        {BACKPACKS.map((b) => {
          const open = backpackOpen(stats, b.id);
          return (
            <button key={b.id} type="button" role="radio" aria-checked={pack === b.id} className="ld-pack" disabled={!open} onClick={() => setPack(b.id)}>
              <Icon name={open ? 'bag' : 'lock'} size={20} />
              <span>
                <b>{b.name}</b>
                <span className="ld-muted">{open ? b.text : `Locked. Goal: ${goalById(b.unlock!).text}`}</span>
              </span>
            </button>
          );
        })}
      </div>
      <h4 className="ld-setup-h">Spice</h4>
      {top > 0 ? (
        <>
          <div className="ld-spice-pick">
            <button type="button" className="ld-icon-btn" onClick={() => setSpice(Math.max(0, spice - 1))} disabled={spice === 0} aria-label="Less spice">
              −
            </button>
            <output className="ld-spice-val" aria-live="polite">
              <span className="ld-peppers" aria-hidden="true">
                {Array.from({ length: Math.max(1, spice) }, (_, i) => (
                  <Icon key={i} name="pepper" size={16} />
                ))}
              </span>
              <b>Spice {spice}</b>
              <span className="ld-muted">{SPICE[spice].name}</span>
            </output>
            <button type="button" className="ld-icon-btn" onClick={() => setSpice(Math.min(top, spice + 1))} disabled={spice >= top} aria-label="More spice">
              +
            </button>
          </div>
          <ol className="ld-spice-list">
            {SPICE.slice(1).map((l, i) => {
              const lv = i + 1;
              if (lv > top + 1) return null;
              return (
                <li key={lv} className={lv <= spice ? 'on' : lv > top ? 'locked' : ''}>
                  <span className="mono">{lv}</span>
                  <span>
                    <b>{l.name}.</b> {lv > top ? `Beat the Rat King on spice ${top} to unlock.` : l.text}
                  </span>
                </li>
              );
            })}
          </ol>
          <p className="ld-note">Every level adds its rule on top of the ones below it.{lv10(top)}</p>
        </>
      ) : (
        <p className="ld-muted">Beat the Rat King to unlock spice levels: harder runs, one step at a time.</p>
      )}
      {replaces && <p className="ld-note">Starting a new run replaces the saved one.</p>}
      <div className="ld-row">
        <button type="button" className="ld-btn ld-pri" onClick={() => onStart(mode, spice, pack)}>
          Start{spice ? ` on spice ${spice}` : ''}
        </button>
        <button type="button" className="ld-btn" onClick={onClose}>
          Cancel
        </button>
      </div>
    </Modal>
  );
}

const lv10 = (top: number) => (top >= MAX_SPICE ? ` Spice ${MAX_SPICE} is the hottest.` : '');

function GoalsPanel({ stats, onClose }: { stats: Stats; onClose: () => void }) {
  const done = goalsDone(stats);
  const top = spiceUnlocked(stats);
  return (
    <Modal title={`Goals · ${done.size} of ${GOALS.length}`} onClose={onClose}>
      <p className="ld-muted">Goals carry over between runs. Each one adds something new to later runs.</p>
      <ul className="ld-goals">
        {GOALS.map((g) => {
          const ok = done.has(g.id);
          const rw = rewardsOf(g.id);
          return (
            <li key={g.id} className={ok ? 'done' : ''}>
              <span className="ld-goal-mark">
                <Icon name={ok ? 'check' : 'trophy'} size={18} title={ok ? 'Done' : 'Not done yet'} />
              </span>
              <span>
                <b>{g.name}</b>
                <span className="ld-muted">
                  {g.text}
                  {g.id === 'naturalist' && !ok && ` (${stats.beaten?.length ?? 0} so far)`}
                </span>
                {rw.length > 0 && <span className="ld-goal-reward">{(ok ? 'Unlocked: ' : 'Unlocks: ') + rw.join(', ')}</span>}
              </span>
            </li>
          );
        })}
      </ul>
      <h4 className="ld-setup-h">Spice ladder</h4>
      <p className="ld-muted">
        {top === 0
          ? 'Beat the Rat King to unlock spice 1. Each win on your hottest level unlocks the next, up to spice 10.'
          : `Spice ${top} of ${MAX_SPICE} unlocked${(stats.bestSpice ?? -1) >= 0 ? `, hottest win on spice ${stats.bestSpice}` : ''}. Pick a level when you start a run.`}
      </p>
    </Modal>
  );
}

function EndView({ run, stats, onNew, onTitle }: { run: Run; stats: Stats; onNew: () => void; onTitle: () => void }) {
  const won = run.screen === 'won';
  const done = run.goals ?? [];
  const spice = spiceOf(run);
  // Beating the Rat King on the highest unlocked level opens the next one.
  const nextSpice = won && spice + 1 === spiceUnlocked(stats) ? spice + 1 : 0;
  return (
    <RoomFrame
      art={won ? 'won' : 'over'}
      cls="ld-end"
      title={won ? 'The Rat King runs off' : 'Time for a long nap'}
      sub={
        won
          ? 'The Rat King drops his crown and scurries off down a drain. You carry the town’s honey back up into the light, and you get the first spoonful.'
          : isEndless(run)
            ? `The endless run ends at ${endlessLabel(totalFloor(run))}: ${totalFloor(run)} floors down.`
            : `The run ends on floor ${floorOf(run)}. The next run starts from the top with a fresh deck.`
      }
    >
      <dl className="ld-summary mono">
        <div>
          <dt>{isEndless(run) ? 'floors down' : 'floor'}</dt>
          <dd>{isEndless(run) ? totalFloor(run) : floorOf(run)}</dd>
        </div>
        <div>
          <dt>fights won</dt>
          <dd>{run.fights}</dd>
        </div>
        <div>
          <dt>deck</dt>
          <dd>{run.deck.length}</dd>
        </div>
        <div>
          <dt>relics</dt>
          <dd>{run.relics.length}</dd>
        </div>
      </dl>
      {spice > 0 && <p className="ld-note">Played on spice {spice}.</p>}
      {(done.length > 0 || nextSpice > 0) && (
        <div className="ld-unlocks">
          <h4>New this run</h4>
          <ul>
            {nextSpice > 0 && (
              <li>
                <Icon name="pepper" size={18} />
                <span>
                  <b>Spice {nextSpice} unlocked.</b> {SPICE[nextSpice].name}: {SPICE[nextSpice].text}
                </span>
              </li>
            )}
            {done.map((id) => (
              <li key={id}>
                <Icon name="trophy" size={18} />
                <span>
                  <b>{goalById(id).name}.</b> {goalById(id).text}
                  {rewardsOf(id).length > 0 && <> Unlocked: {rewardsOf(id).join(', ')}.</>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="ld-row">
        <button type="button" className="ld-btn ld-pri" onClick={onNew}>
          New run
        </button>
        <button type="button" className="ld-btn" onClick={onTitle}>
          Title screen
        </button>
      </div>
    </RoomFrame>
  );
}

/** `top` stays pinned under the title while the rest scrolls (tabs, filters, notes). */
/* ---------- settings ---------- */

function SoundPanel({ snd, setSnd }: { snd: SoundSettings; setSnd: (s: SoundSettings) => void }) {
  const slider = (key: 'sfx' | 'music', label: string) => {
    const v = Math.round(snd[key] * 100);
    return (
      <label className="ld-sound-row">
        <span>{label}</span>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={v}
          disabled={snd.muted}
          aria-valuetext={`${v}%`}
          onChange={(e) => setSnd({ ...snd, [key]: +e.target.value / 100 })}
          // A short sample at the new level when you let go.
          onPointerUp={() => key === 'sfx' && sfx('hand', 0.5)}
          onKeyUp={() => key === 'sfx' && sfx('hand', 0.5)}
        />
        <span className="mono ld-sound-val">{v}%</span>
      </label>
    );
  };
  return (
    <div className="ld-sound">
      <label className="ld-sound-row ld-sound-switch">
        <span>
          <b>Sound</b>
          <span className="ld-muted">Effects and music, made in your browser.</span>
        </span>
        <input type="checkbox" role="switch" checked={!snd.muted} onChange={(e) => setSnd({ ...snd, muted: !e.target.checked })} />
      </label>
      {slider('sfx', 'Sound effects')}
      {slider('music', 'Music')}
    </div>
  );
}

/* ---------- full screen, theme and help ---------- */

type Fullscreen = { can: boolean; on: boolean; toggle: () => void };

/** Browser full screen for the whole page, kept in step when the player leaves it with Esc or a gesture. */
function useFullscreen(): Fullscreen {
  const [on, setOn] = useState(() => typeof document !== 'undefined' && !!document.fullscreenElement);
  useEffect(() => {
    const sync = () => setOn(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  const can = typeof document !== 'undefined' && !!document.fullscreenEnabled && !!document.documentElement.requestFullscreen;
  const toggle = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  };
  return { can, on, toggle };
}

type ThemePref = 'system' | 'light' | 'dark';
type ThemeWindow = Window & { __setTheme?: (t: ThemePref) => void; __themePref?: () => ThemePref };

/** The theme the page's inline script applies (see Base.astro): a saved choice, or the system setting. */
function useTheme(): [ThemePref, 'light' | 'dark', (t: ThemePref) => void] {
  const w = (typeof window !== 'undefined' ? window : {}) as ThemeWindow;
  const read = (): ThemePref => w.__themePref?.() ?? 'system';
  const shown = () => (typeof document !== 'undefined' && document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
  const [pref, setPref] = useState<ThemePref>(read);
  const [now, setNow] = useState<'light' | 'dark'>(shown);
  useEffect(() => {
    const sync = () => {
      setPref(read());
      setNow(shown());
    };
    window.addEventListener('themechange', sync);
    return () => window.removeEventListener('themechange', sync);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return [pref, now, (t) => w.__setTheme?.(t)];
}

/** One tap swaps light and dark (and remembers it); the Settings panel can go back to following the system. */
function ThemeButton() {
  const [, now, set] = useTheme();
  const next = now === 'light' ? 'dark' : 'light';
  return (
    <button type="button" className="ld-icon-btn" onClick={() => set(next)} aria-label={`Switch to ${next} theme`} title={`Switch to ${next} theme`}>
      <Icon name={now === 'light' ? 'sun' : 'moon'} size={18} />
    </button>
  );
}

function ThemePanel() {
  const [pref, , set] = useTheme();
  const opts: [ThemePref, string][] = [
    ['system', 'System'],
    ['light', 'Light'],
    ['dark', 'Dark'],
  ];
  return (
    <div className="ld-sound-row ld-theme-row">
      <span>
        <b>Theme</b>
      </span>
      <div className="ld-seg" role="radiogroup" aria-label="Theme">
        {opts.map(([id, label]) => (
          <button key={id} type="button" role="radio" aria-checked={pref === id} className="ld-seg-btn" onClick={() => set(id)}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

function HelpPanel() {
  return (
    <>
      <ol className="ld-help-steps">
        {steps.map((st) => (
          <li key={st.title}>
            <b>{st.title}.</b> {st.body}
          </li>
        ))}
      </ol>
      {faqs.map((f) => (
        <details key={f.q} className="ld-help-q">
          <summary>{f.q}</summary>
          <p>{f.a}</p>
        </details>
      ))}
    </>
  );
}

function Modal({ title, onClose, top, children }: { title: string; onClose: () => void; top?: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog ref={ref} className="ld-modal" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-label={title}>
      <div className="ld-modal-top">
        <div className="ld-modal-head">
          <h3>{title}</h3>
          <button type="button" className="ld-icon-btn ld-x" onClick={onClose} aria-label="Close">
            <Icon name="close" size={18} />
          </button>
        </div>
        {top}
      </div>
      <div className="ld-modal-body">{children}</div>
    </dialog>
  );
}
