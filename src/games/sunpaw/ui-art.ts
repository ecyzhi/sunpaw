// Felt art made in ComfyUI: the counters' icons in ./art/ui/, one picture per room
// and chapter in ./art/rooms/ (<chapter>-<room>, the sewer's without a chapter; its
// subject in the middle, a pipe or branch across the top) and one
// per relic in ./art/relics/ (named after the relic's id, on dark teal felt).
// Looked up by file name; without a picture the drawn icon is used.
// The logo, ./art/logo.webp, is a felt patch cut out of its background.

const load = (files: Record<string, string>) =>
  Object.fromEntries(Object.entries(files).map(([path, url]) => [path.split('/').pop()!.replace('.webp', ''), url])) as Record<string, string | undefined>;

export { default as LOGO } from './art/logo.webp?url';
export const UI = load(import.meta.glob<string>('./art/ui/*.webp', { eager: true, query: '?url', import: 'default' }));
export const ROOMS = load(import.meta.glob<string>('./art/rooms/*.webp', { eager: true, query: '?url', import: 'default' }));
export const RELIC_ART = load(import.meta.glob<string>('./art/relics/*.webp', { eager: true, query: '?url&no-inline', import: 'default' }));

export type RoomArt = 'camp' | 'treasure' | 'event' | 'shop' | 'reward' | 'over' | 'won';
