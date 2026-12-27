// What drifts through a chapter's scene: leaves in the city, drips in the sewer, spray at
// sea, fireflies on the island, mist in the mangrove. Drawn and moved in air.css. Each
// piece gets its own place, size and pace from its number, so they never move together.

import type { CSSProperties } from 'react';
import type { ChapterId } from './data';
import './air.css';

type Bit = 'leaf' | 'fly' | 'drip' | 'spray' | 'petal' | 'mist';

const IN_THE_AIR: Record<ChapterId, [Bit, number][]> = {
  city: [
    ['leaf', 5],
    ['fly', 4],
  ],
  sewer: [
    ['drip', 4],
    ['mist', 2],
  ],
  sea: [
    ['spray', 9],
    ['mist', 2],
  ],
  island: [
    ['fly', 10],
    ['petal', 3],
  ],
  mangrove: [
    ['mist', 3],
    ['fly', 5],
  ],
};

/** A steady "random" number from 0 to 1 for piece i. */
const spread = (i: number, salt: number) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export function Air({ chapter }: { chapter: ChapterId }) {
  return (
    <div className="ld-air" aria-hidden="true">
      {IN_THE_AIR[chapter].flatMap(([bit, n], kind) =>
        Array.from({ length: n }, (_, i) => {
          const k = i + kind * 20;
          const style = { '--x': ((i + 0.15 + spread(k, 1) * 0.7) / n).toFixed(3), '--y': spread(k, 2).toFixed(3), '--s': spread(k, 3).toFixed(3), '--t': spread(k, 4).toFixed(3) } as CSSProperties;
          return <i key={`${bit}${i}`} className={`ld-bit-${bit}`} style={style} />;
        }),
      )}
    </div>
  );
}

/** Tufts of felt that fly off a fighter when it takes a big hit. */
export function Fluff({ n = 14 }: { n?: number }) {
  return (
    <span className="ld-fluff" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <i key={i} style={{ '--a': `${Math.round((i / n) * 360 + spread(i, 5) * 24)}deg`, '--d': (0.55 + spread(i, 6) * 0.6).toFixed(2), '--s': spread(i, 7).toFixed(2) } as CSSProperties} />
      ))}
    </span>
  );
}
