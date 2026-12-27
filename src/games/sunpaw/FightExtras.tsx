// What is laid over a fight now and then: a boss's name as he drops in, and the
// tips of the first fight.

import { useEffect, useMemo, type ReactNode } from 'react';
import { CHAPTERS, enemyById } from './data';
import { chapterOf, evaluate, intentOf, scoreHand, atkOf, type Card, type Run, type Score } from './engine';

/** How long a boss's name stays up. */
export const INTRO_MS = 2100;

export function BossIntro({ run, onDone }: { run: Run; onDone: () => void }) {
  const def = enemyById(run.battle!.enemy.id);
  const chapter = chapterOf(run);
  useEffect(() => {
    const key = () => onDone();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onDone]);
  return (
    <div className="ld-intro" role="status" onPointerDown={onDone}>
      <div>
        <span>Boss of chapter {CHAPTERS.indexOf(chapter) + 1}</span>
        <b>{def.name}</b>
        <p>{def.text.replace(/^Boss\. /, '')}</p>
      </div>
    </div>
  );
}

/** The cards in hand that would hit hardest together, for the first tip to point at. */
export function bestCards(run: Run): Card[] {
  const hand = run.battle!.hand;
  let best: Card[] = [];
  let top = -1;
  for (let m = 1; m < 1 << hand.length; m++) {
    const cards = hand.filter((_, i) => m & (1 << i));
    // Only cards that count: no extra ones along for the ride.
    if (cards.length > 5 || evaluate(cards)!.scoring.length !== cards.length) continue;
    const s = scoreHand(run, cards)!;
    const worth = s.dmg + s.block;
    if (worth > top) (top = worth), (best = cards);
  }
  return best;
}

export type TipStep = 'pick' | 'play' | 'enemy' | 'turn';

/** Which tip fits the fight right now. `read` is set once the one about the enemy is closed. */
export function useTip(on: boolean, run: Run, sel: number[], score: Score | null, read: boolean): { step: TipStep; cards: Card[] } | null {
  const b = run.battle!;
  const opening = on && b.turn === 1 && b.playedThisFight === 0;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const cards = useMemo(() => (opening ? bestCards(run) : []), [opening, b.hand]);
  if (!on) return null;
  if (!opening) return { step: read ? 'turn' : 'enemy', cards: [] };
  const all = cards.every((c) => sel.includes(c.id));
  // Picking something else is fine too, once it makes a hand.
  const other = sel.some((id) => !cards.some((c) => c.id === id)) && !!score && score.name !== 'High card';
  return all || other ? { step: 'play', cards: [] } : { step: 'pick', cards };
}

export function Tip({ run, tip, score, onNext, onClose }: { run: Run; tip: { step: TipStep; cards: Card[] }; score: Score | null; onNext: () => void; onClose: () => void }) {
  let text: ReactNode;
  let button = '';
  if (tip.step === 'pick') {
    const name = evaluate(tip.cards)!.name;
    text = (
      <>
        Fight with poker hands! Tap the <b>glowing cards</b>: together they make a <b>{name}</b>.
      </>
    );
  } else if (tip.step === 'play') {
    text = score ? (
      <>
        <b>{score.name}!</b> The big number is your score. Most cards turn it into damage, blue Shields into block. Tap <b>Play hand</b>.
      </>
    ) : null;
  } else if (tip.step === 'enemy') {
    const m = intentOf(run);
    const hit = m.atk ? atkOf(m, run.battle!.enemy.str) * (m.hits ?? 1) + (m.pierce ?? 0) : 0;
    text = (
      <>
        The tag over the enemy shows its <b>next move</b>
        {hit ? `: this one hits for ${hit}` : ''}. Block soaks up hits, so play Shields when a big one is coming.
      </>
    );
    button = 'Got it';
  } else {
    text = (
      <>
        You get <b>2 hands and 2 discards</b> a turn, then the enemy moves. Bad cards? Pick some and tap <b>Discard</b> to draw new ones.
      </>
    );
    button = 'Let’s go';
  }
  return (
    <div className={`ld-tip ld-tip-${tip.step}`} role="status">
      <p>{text}</p>
      <div>
        {button ? (
          <button type="button" className="ld-btn ld-pri ld-small" onClick={onNext}>
            {button}
          </button>
        ) : (
          <button type="button" className="ld-tip-skip" onClick={onClose}>
            Skip tips
          </button>
        )}
      </div>
    </div>
  );
}
