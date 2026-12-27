// Short movements in a fight, played on top of the idle ones in fight.css. They use the
// Web Animations API so the same one can start again before the last has ended, which
// happens when an enemy hits several times.

export const reduceMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

type Box = HTMLElement | null;

function play(el: Element | null | undefined, frames: Keyframe[], ms: number, easing = 'ease-out', delay = 0) {
  if (!el || reduceMotion()) return;
  el.animate(frames, { duration: ms, easing, delay, fill: delay ? 'backwards' : 'none' });
}
const body = (ent: Box) => ent?.querySelector('.ld-fighter');

/** A fighter throws itself at the other one: `dir` 1 is to the right. */
export function lunge(ent: Box, dir: 1 | -1) {
  play(
    body(ent),
    [
      { transform: 'none' },
      { transform: `translate(${-8 * dir}px, 2px) rotate(${-2 * dir}deg) scale(1.02, 0.98)`, offset: 0.2 },
      { transform: `translate(${34 * dir}px, -5px) rotate(${4 * dir}deg)`, offset: 0.5 },
      { transform: 'none' },
    ],
    340,
    'cubic-bezier(0.3, 0.7, 0.4, 1)',
  );
}

/** A fighter is hit: a white flash, held a moment longer on a big hit, a squash and a shake. */
export function struck(ent: Box, big: boolean) {
  const d = big ? 15 : 7;
  play(
    ent,
    [{ transform: 'none' }, { transform: `translateX(${-d}px)` }, { transform: `translateX(${d}px)` }, { transform: `translateX(${-d / 2}px)` }, { transform: 'none' }],
    big ? 420 : 300,
    'ease-out',
  );
  play(body(ent), [{ transform: 'none' }, { transform: big ? 'scale(1.1, 0.86)' : 'scale(1.04, 0.95)', offset: 0.25 }, { transform: 'none' }], big ? 420 : 280);
  play(
    ent?.querySelector('.ld-lit img'),
    [{ filter: 'brightness(2.4) saturate(1.1)' }, { filter: 'brightness(2.2) saturate(1.1)', offset: big ? 0.4 : 0.15 }, { filter: 'brightness(1.12)' }],
    big ? 420 : 300,
  );
}

/** A hit that block soaked up: the bubble gives a little. */
export function guarded(ent: Box) {
  play(body(ent), [{ transform: 'none' }, { transform: 'scale(0.96, 0.98)', offset: 0.3 }, { transform: 'none' }], 260);
}

/** A move that isn't an attack: a hop on the spot. */
export function hop(ent: Box) {
  play(
    body(ent),
    [{ transform: 'none' }, { transform: 'scale(1.05, 0.93)', offset: 0.2 }, { transform: 'translateY(-14px) scale(0.98, 1.04)', offset: 0.5 }, { transform: 'none' }],
    420,
  );
}

/** The whole scene jolts under a big hit. */
export function quake(root: Box) {
  play(
    root,
    [
      { transform: 'none' },
      { transform: 'translate(7px, 5px)' },
      { transform: 'translate(-6px, -4px)' },
      { transform: 'translate(4px, -3px)' },
      { transform: 'translate(-2px, 2px)' },
      { transform: 'none' },
    ],
    380,
    'linear',
  );
}

/** An enemy comes into the fight from its side. A boss drops in, once its name is up. */
export function arrive(ent: Box, boss: boolean) {
  if (boss) {
    play(
      body(ent),
      [
        { transform: 'translateY(-70%) scale(0.95, 1.08)', opacity: 0 },
        { transform: 'translateY(0) scale(1.1, 0.84)', opacity: 1, offset: 0.55 },
        { transform: 'translateY(-3%) scale(0.98, 1.03)', offset: 0.78 },
        { transform: 'none' },
      ],
      620,
      'ease-in',
      500,
    );
  } else play(body(ent), [{ transform: 'translateX(45%)', opacity: 0 }, { transform: 'translateX(-3%)', opacity: 1, offset: 0.75 }, { transform: 'none' }], 420);
}
