// Felt UI art made in ComfyUI (see art-candidates on the art/ui-candidates branch):
// HUD icons and UI pieces in ./art/ui/, one illustrated scene per room in ./art/rooms/.
// Looked up by file name; a missing file just means the code-drawn fallback is used.

const load = (files: Record<string, string>) =>
  Object.fromEntries(Object.entries(files).map(([path, url]) => [path.split('/').pop()!.replace('.webp', ''), url])) as Record<string, string | undefined>;

export const UI = load(import.meta.glob<string>('./art/ui/*.webp', { eager: true, query: '?url', import: 'default' }));
export const ROOMS = load(import.meta.glob<string>('./art/rooms/*.webp', { eager: true, query: '?url', import: 'default' }));

export type RoomArt = 'camp' | 'treasure' | 'event' | 'shop' | 'reward' | 'over' | 'won';
