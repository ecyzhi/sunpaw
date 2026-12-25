// Felt art made in ComfyUI: the counters' icons in ./art/ui/ and one picture per
// room in ./art/rooms/ (its subject in the middle, a copper pipe across the top).
// Looked up by file name; a missing icon falls back to the drawn one.

const load = (files: Record<string, string>) =>
  Object.fromEntries(Object.entries(files).map(([path, url]) => [path.split('/').pop()!.replace('.webp', ''), url])) as Record<string, string | undefined>;

export const UI = load(import.meta.glob<string>('./art/ui/*.webp', { eager: true, query: '?url', import: 'default' }));
export const ROOMS = load(import.meta.glob<string>('./art/rooms/*.webp', { eager: true, query: '?url', import: 'default' }));

export type RoomArt = 'camp' | 'treasure' | 'event' | 'shop' | 'reward' | 'over' | 'won';
