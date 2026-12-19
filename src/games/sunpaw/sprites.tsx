// Felt sprites, illustrated and keyed to WebP under ./art/sprites/.
// Each one is shown with <img>: the browser decodes the picture once and
// can then move or shake it cheaply on phones. An enemy's picture is the file
// named after its id (the original enemy ids, kept so saved runs still load).
// Variant enemies use recoloured copies of older art, made by
// scripts/tint-sprites.py.

const FILES = import.meta.glob<string>('./art/sprites/*.webp', { eager: true, query: '?url', import: 'default' });
const ART: Record<string, string> = Object.fromEntries(Object.entries(FILES).map(([path, url]) => [path.split('/').pop()!.replace('.webp', ''), url]));

const Sprite = ({ src, label }: { src: string; label: string }) => (
  <img className="ld-felt" src={src} alt={label} width={384} height={384} draggable={false} decoding="async" />
);

/** Beru's art, also used as the "you are here" marker on the sewer map. */
export const beruArt = ART.beru;

export function PlayerSprite() {
  return <Sprite src={ART.beru} label="Beru the sun bear" />;
}

export function PeddlerSprite() {
  return <Sprite src={ART.raccoon} label="The raccoon peddler" />;
}

export function EnemySprite({ id, name }: { id: string; name: string }) {
  const src = ART[id];
  return src ? <Sprite src={src} label={name} /> : null;
}
