// Felt sprites, illustrated and keyed to WebP under ./art/sprites/.
// Each one is shown with <img>: the browser decodes the picture once and
// can then move or shake it cheaply on phones. An enemy's picture is the file
// named after its id (the original enemy ids, kept so saved runs still load).
// scripts/felt-sticker.py turns a ComfyUI render into a sprite.

import type { CSSProperties } from 'react';
import boxes from './art/masks/index.json';

const FILES = import.meta.glob<string>('./art/sprites/*.webp', { eager: true, query: '?url', import: 'default' });
const ART: Record<string, string> = Object.fromEntries(Object.entries(FILES).map(([path, url]) => [path.split('/').pop()!.replace('.webp', ''), url]));

const Sprite = ({ src, label }: { src: string; label: string }) => (
  <img className="ld-felt" src={src} alt={label} width={384} height={384} draggable={false} decoding="async" />
);

/** A character's picture on its own, for the map. */
export const artOf = (id: string) => ART[id];

export function PlayerSprite() {
  return <Sprite src={ART.beru} label="Beru the sun bear" />;
}

export function EnemySprite({ id, name }: { id: string; name: string }) {
  const src = ART[id];
  return src ? <Sprite src={src} label={name} /> : null;
}

/* ---------- in a fight ----------
   There the characters stand in the sewer without their sticker border: a small
   mask per sprite (art/masks/, made by scripts/fighter-masks.py) hides it. */

const MASK_FILES = import.meta.glob<string>('./art/masks/*.webp', { eager: true, query: '?url&no-inline', import: 'default' });
const MASKS: Record<string, string> = Object.fromEntries(Object.entries(MASK_FILES).map(([path, url]) => [path.split('/').pop()!.replace('.webp', ''), url]));
const FLYING = new Set(['cave-bats', 'night-bats', 'lantern-moth', 'sunset-moth', 'sewer-wraith', 'jelly-twins', 'cheeky-gull', 'hornet-guards', 'mosquito-trio', 'sword-fish', 'archer-fish', 'puffer-fish', 'hammer-shark', 'moray-eel']);

/** Where a character's head and feet are in its picture, so everyone stands on the same ground. */
export function fighterBox(id: string) {
  const box = (boxes as Record<string, { head: number; feet: number }>)[id] ?? { head: 0.03, feet: 0.97 };
  return { '--head': box.head, '--feet': box.feet, '--fly': FLYING.has(id) ? 0.1 : 0 } as CSSProperties;
}

export function Fighter({ id, label }: { id: string; label: string }) {
  if (!ART[id]) return null;
  return (
    <span className={`ld-fighter${FLYING.has(id) ? ' ld-flier' : ''}`}>
      <span className="ld-lit" style={MASKS[id] ? ({ '--mask': `url("${MASKS[id]}")` } as CSSProperties) : undefined}>
        <img src={ART[id]} alt={label} width={384} height={384} draggable={false} decoding="async" />
      </span>
    </span>
  );
}
