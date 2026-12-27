// Small line icons for suits, map rooms, relics and enemy moves. They use
// currentColor so they follow the theme.

const P: Record<string, string> = {
  blade: 'M14.5 17.5L3 6V3h3l11.5 11.5zM13 19l6-6M16 16l4 4M19 21l2-2',
  shield: 'M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z',
  herb: 'M5 21c0-9 5-15 15-16-1 10-7 15-15 16zM5 21L14 11',
  rune: 'M12 22a7 7 0 0 0 7-7c0-4.5-3.5-7-4.5-12-1.5 2.5-2 4.5-2 6.5C11 8 10 6.5 10 5c-2.5 2.5-5 5.5-5 10a7 7 0 0 0 7 7zM12 22a3 3 0 0 0 3-3c0-2-1.5-3-2-5-1 1.5-4 3-4 5a3 3 0 0 0 3 3z',
  wraith: 'M5 21V11a7 7 0 0 1 14 0v10l-2.5-2-2.3 2-2.2-2-2.2 2-2.3-2zM9.5 11h.01M14.5 11h.01',
  fight: 'M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2M14.5 6.5L18 3h3v3l-3.5 3.5M5 14l4 4M7 17l-3 3M3 19l2 2',
  elite: 'M12 3a8 8 0 0 0-8 8c0 3 1.5 4.5 3 5.5V20h10v-3.5c1.5-1 3-2.5 3-5.5a8 8 0 0 0-8-8zM9 11h.01M15 11h.01M10 20v-2M14 20v-2',
  event: 'M9 9a3 3 0 1 1 4 2.8c-.7.3-1 1-1 1.7V14M12 18h.01',
  camp: 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 3-6 0 2 1 3 2 3 0-3-1-5 0-7zM4 21l16-4M4 17l16 4',
  shop: 'M4 8h16l-1 12H5zM8 8a4 4 0 0 1 8 0',
  treasure: 'M3 10h18v10H3zM3 10a9 6 0 0 1 18 0M12 13v3',
  boss: 'M3 18h18L19 7l-4 5-3-7-3 7-4-5z',
  stone: 'M3 15l6-9h9l3 6-6 7H6zM9 6l3 6h9',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',
  moon: 'M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11z',
  lantern: 'M9 3h6M10 3v2M14 3v2M7 7h10l-1 11H8zM7 7l1-2h8l1 2M8 18h8v3H8zM12 10c-1.2 1.5-1.2 3 0 4.5 1.2-1.5 1.2-3 0-4.5z',
  hearth: 'M4 20V9l8-6 8 6v11zM12 18c-2 0-3-1.5-3-3 0-2 3-4 3-4s3 2 3 4c0 1.5-1 3-3 3z',
  leaf: 'M5 21c0-9 5-15 15-16-1 10-7 15-15 16zM5 21L14 11',
  coin: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v8M9.5 10h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3h4',
  arrow: 'M4 20L20 4M20 4h-7M20 4v7M4 20l3-1M4 20l1-3',
  fang: 'M5 4h14l-3 9-2-5-2 12-2-12-2 5z',
  crown: 'M3 18h18L19 7l-4 5-3-7-3 7-4-5z',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
  flag: 'M5 21V4M5 4h12l-3 4 3 4H5',
  moss: 'M4 18c2-6 5-6 6-2 1-5 4-5 5 0 1-3 4-3 5 2zM8 10h.01M14 7h.01M18 11h.01',
  dice: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 8h.01M16 16h.01M12 12h.01',
  thorn: 'M4 20C8 16 12 12 20 4M9 15l-3-1M13 11l1-3M15 9l3 1M11 13l-1 3',
  anvil: 'M3 7h13a5 5 0 0 1-5 5H9v4h5v3H6v-3h1v-4H3z',
  seal: 'M12 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM9 14l-2 7 5-3 5 3-2-7',
  target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2z',
  drop: 'M12 3s7 7 7 12a7 7 0 0 1-14 0c0-5 7-12 7-12z',
  drum: 'M4 8c0-2 4-3 8-3s8 1 8 3v8c0 2-4 3-8 3s-8-1-8-3zM4 8c0 2 4 3 8 3s8-1 8-3M8 3l3 6M16 3l-3 6',
  atk: 'M14.5 17.5L3 6V3h3l11.5 11.5zM13 19l6-6M16 16l4 4M19 21l2-2',
  blk: 'M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z',
  str: 'M12 20V4M6 10l6-6 6 6',
  weak: 'M12 4v16M6 14l6 6 6-6',
  dim: 'M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11z',
  heal: 'M12 5v14M5 12h14',
  shred: 'M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5zM13 5l-3 6h4l-3 7',
  frail: 'M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5zM12 8v7M9 12l3 3 3-3',
  bleed: 'M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z',
  deck: 'M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM9 8h6',
  heart: 'M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z',
  gold: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v8',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v6M12 7.5v.01',
  menu: 'M4 7h16M4 12h16M4 17h16',
  pierce: 'M12 22a7 7 0 0 0 7-7c0-4.5-3.5-7-4.5-12-1.5 2.5-2 4.5-2 6.5C11 8 10 6.5 10 5c-2.5 2.5-5 5.5-5 10a7 7 0 0 0 7 7zM12 22a3 3 0 0 0 3-3c0-2-1.5-3-2-5-1 1.5-4 3-4 5a3 3 0 0 0 3 3z',
  sort: 'M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4',
  close: 'M6 6l12 12M18 6L6 18',
  expand: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  shrink: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5',
  sound: 'M4 9h4l5-4v14l-5-4H4zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12',
  mute: 'M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6',
  jar: 'M8 3h8M7 6h10M7 6c-2 2-3 4-3 7 0 4 3 8 8 8s8-4 8-8c0-3-1-5-3-7M9 13c1 1 2 1.5 3 1.5s2-.5 3-1.5',
  hat: 'M3 17c3-2 15-2 18 0l-2 3c-3-1.5-11-1.5-14 0zM5 15.5L4 9c2-4 14-4 16 0l-1 6.5M12 8.5v3M10.5 10h3',
  comb: 'M8 3l4 2.3v4.6L8 12.2 4 9.9V5.3zM16 3l4 2.3v4.6l-4 2.3-4-2.3V5.3zM12 9.9l4 2.3v4.6l-4 2.3-4-2.3v-4.6z',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z',
  piggy: 'M4 12a7 6 0 0 1 13-3h2l-1 3 2 1v3h-2l-1 2v3h-3v-2h-4v2H6v-3c-1.3-1.1-2-2.5-2-4zM11 6h3M15 11h.01',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
  clover: 'M12 12V9a3 3 0 1 0-3 3zM12 12h3a3 3 0 1 0-3-3zM12 12v3a3 3 0 1 0 3-3zM12 12H9a3 3 0 1 0 3 3z',
  pepper: 'M14 6c-4 0-6 3-7 7s-3 6-5 7c6 1 12-2 14-6 1.5-3 1-6-2-8zM14 6c0-2 1-3 3-3M14 6c2 0 3 1 4 2',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M9 17h6v4H9z',
  lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4',
  check: 'M5 12l5 5L20 7',
  bag: 'M5 8h14l-1 13H6zM9 8V6a3 3 0 0 1 6 0v2M9 12h6',
  lid: 'M3 14a9 4 0 0 0 18 0M3 14a9 4 0 0 1 18 0M9 10h6v-2a3 3 0 0 0-6 0z',
  duck: 'M4 13h12a4 4 0 0 0 0-1 4 4 0 1 0-6-3.5M10 8.5c0 1 .5 2 1 2.5M17 9l3-1-1 3M4 13c0 4 3 7 8 7s7-3 7-6M14 7.5h.01',
  acorn: 'M5 10a7 4 0 0 1 14 0zM12 6V3M6 10c0 6 3 10 6 11 3-1 6-5 6-11',
  scarf: 'M5 6c4 2 10 2 14 0v4c-4 2-10 2-14 0zM14 11l1 9h3l-1-9M15 15h3',
  sling: 'M12 21v-9M12 12L6 3M12 12l6-9M6 3c2 3 10 3 12 0M12 7.5a1.5 1.5 0 1 0 0 .01',
  wand: 'M4 20L14 10M16 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM20 9a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM18 13a1 1 0 1 0 0 2 1 1 0 0 0 0-2z',
  muffs: 'M5 14a7 7 0 0 1 14 0M3 14a2 2 0 0 1 2-2h1v6H5a2 2 0 0 1-2-2zM21 14a2 2 0 0 0-2-2h-1v6h1a2 2 0 0 0 2-2z',
  boat: 'M3 15h18l-3 5H6zM12 15V4l6 9H12M12 6l-5 7h5',
  bee: 'M12 7a5 6 0 1 0 0 12 5 6 0 0 0 0-12zM7.5 11h9M7.5 15h9M10 7c-1-3-4-4-6-3 0 2 2 4 6 4M14 7c1-3 4-4 6-3 0 2-2 4-6 4',
  cookie: 'M12 3a9 9 0 1 0 9 9 3 3 0 0 1-3-3 3 3 0 0 1-3-3 3 3 0 0 1-3-3zM9 10h.01M8 15h.01M13 14h.01M15 18h.01',
  quilt: 'M4 4h16v16H4zM12 4v16M4 12h16M4 8l4-4M12 16l4 4M16 4l4 4M4 16l4 4',
  hug: 'M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11zM8 12c1.5 1.5 6.5 1.5 8 0',
  steal: 'M5 8h14l-1 13H6zM9 8V6a3 3 0 0 1 6 0v2M12 11v6M9.5 14.5L12 17l2.5-2.5',
  spikes: 'M3 20l3-8 3 8 3-12 3 12 3-8 3 8z',
  leech: 'M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11zM12 11v6M9 14h6',
};

const FILLED = new Set(['blade', 'shield', 'herb', 'rune']);

export function Icon({ name, size = 18, title }: { name: string; size?: number; title?: string }) {
  const d = P[name] ?? P.rune;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
    >
      {title && <title>{title}</title>}
      {FILLED.has(name) && <path d={d.split('M').slice(0, 2).join('M')} fill="currentColor" fillOpacity=".2" stroke="none" />}
      <path d={d} />
    </svg>
  );
}

/** The raw path for an icon, for drawing inside another SVG. */
export const iconPath = (name: string) => P[name] ?? P.rune;
