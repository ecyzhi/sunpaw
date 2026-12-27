# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

Sunpaw: a cute roguelike deckbuilder played in the browser. A baby sun bear follows his stolen honey, and then finds his way home, by playing poker hands. The story has five chapters of twelve floors, each with its own enemies and boss. There is also an endless mode (every depth is a random chapter, harder each time).

The game was copied from `src/games/sunpaw/` in the personal site repo `ecyzhi/ecyzhi.github.io` (live at `ecyzhi.com/games/sunpaw/`), at commit `b677ff4`. Development continues here. This repo deploys to GitHub Pages as a project site at `https://ecyzhi.com/sunpaw/` (the user site `ecyzhi.github.io` owns the custom domain). The site repo keeps its own, separate copy at `/games/sunpaw/`; changes made here do not reach that copy.

Stack: [Astro](https://astro.build) static site with one React island. The page mounts the game with `client:only="react"`. The page is the game and nothing else: it fills the window, with no site header or footer.

## Commands

```bash
npm install
npm run dev      # local dev server at http://localhost:4321
npm run check    # astro check (TypeScript + .astro diagnostics)
npm run build    # static output in dist/
npm run preview  # serve dist/
```

There is no test suite. `npm run check && npm run build` is what CI runs on pull requests (`.github/workflows/ci.yml`). Every push to `main` builds and deploys to GitHub Pages (`.github/workflows/deploy.yml`; the repo's Pages source must be set to GitHub Actions).

The build uses `base: '/sunpaw'` (`astro.config.mjs`). Never hard-code root paths like `/favicon.png`: use `import.meta.env.BASE_URL` for links and files in `public/`, and import assets from `src/` so Vite adds the base.

## Layout

- `src/games/sunpaw/` is the game. Keep game code here, and keep it free of site or page concerns.
  - `engine.ts` holds the rules. Every function takes a `Run` and changes it in place; the React side clones the run first. Randomness comes from a seeded generator stored in the run, so a saved run resumes exactly. Also holds map generation, scoring (`evaluate`, `scoreHand`, `playHand`), enemy turns (`endTurn`), shop/camp/event actions, `EVENTS`, and save/load.
  - `data.ts` is static content: suits, poker hands, card mods, relics, enemies and their intents, the story's chapters (`CHAPTERS`), starting backpacks and the spice levels (difficulty ladder).
  - `meta.ts` is what lasts between runs: goals, what each unlocks (relics marked `unlock` in `data.ts`, backpacks, spice levels), and `progress`, which `Sunpaw.tsx` calls after every action to compare the run before and after and update the profile. The engine never touches the profile: `newRun` gets the spice level, backpack and unlocked relics as options and keeps them in the run.
  - `Sunpaw.tsx` is the whole UI (title, map, battle, reward, shop, camp, event, treasure, game over, gallery, menu), plus the theme switch (title corner and Settings) and browser full screen (`useFullscreen`).
  - `sprites.tsx` loads every WebP in `art/sprites/` and picks an enemy's art by file name (the enemy id). `Fighter` draws a character standing in a scene without its sticker border, using the small masks in `art/masks/` made by `scripts/fighter-masks.py`: run that script after adding or changing a sprite, or the character keeps its border and may not stand on the ground. `scripts/felt-sticker.py` turns a ComfyUI render on a plain background into a sprite: it cuts the subject out, centres it, adds the cream sticker border and writes its fight mask (list the id in `CUTOUT` in `fighter-masks.py` to keep that mask; best for characters with cream or white felt at the edge). The second batch of enemies was made that way (Z-Image Turbo; the workflow is embedded in the source PNGs on the `art/enemy-candidates` branch).
  - `audio.ts` is all sound, made in code with the Web Audio API (no audio files): buses (sfx, music, duck, master, limiter), named sound effects (`sfx`), procedural music whose mood (`setMood`: calm, battle, boss) changes on bar lines, and the sound settings. `Sunpaw.tsx` plays cues in `playCues` by comparing the run before and after each action. Audio starts on the first tap or key press.
  - `icons.tsx` holds inline SVG icons; `help.ts` holds the How to play steps and FAQ, shown from the title screen's How to play button and in the in-run menu.
  - `game.css` is the look: a felt and copper sewer at night (class prefix `ld-`, from the game's old name Lantern Deep). It has the shared pieces (felt buttons `.ld-btn`, the counters hung from the pipe `.ld-tags`, felt cards `.ld-fc`), the map, the rooms and the menus. `ui-art.ts` finds the counters' icons (`art/ui/`), one picture per room and chapter (`art/rooms/<chapter>-<room>.webp`, the sewer's just `<room>.webp`, which is also the fallback: 1344x832, the subject in the middle and a pipe or branch across the top, so phones can crop the sides) and one per relic (`art/relics/<relic id>.webp`, 168x168 on dark teal felt; a relic without one shows its drawn `icon`), plus the logo on the title screen (`art/logo.webp`, a felt patch with a clear background).
  - `fight.css` is the fight, and the title screen, which uses the same scene (`.ld-lantern`). Sizes derive from each other, from the hand up: card size, then `--foot` (the line the fighters stand on), then the scene's height, so the picture's ground, pipe and tunnel stay lined up with what is placed on them at any window shape. Each chapter has two scene pictures in `art/fight/` (`<chapter>-tall.webp` for tall phones, `<chapter>-wide.webp` for everything else; the sewer's are `scene-*.webp`), and fractions say where things are in each: the sewer's at the top of the file, the others' in the `.ld-ch-<chapter>` rules, which only list what differs. Update them if a picture changes. Portrait shows the hand as two overlapping rows, landscape as one fan. In portrait a card's tap area is a fixed strip (`::before`), the same size in both rows, that doesn't move when the card lifts.
- `src/pages/index.astro` is the only page: just the game, sized to the window (see Full screen below).
- `src/layouts/Base.astro` is the HTML shell: meta tags, fonts, and the inline theme script that defines `window.__setTheme` and `window.__themePref`, which the game's theme controls call.
- `src/styles/global.css` is the site's design tokens and base styles, copied as is. The game relies on them.
- `public/` holds the app icons and favicons (made from Beru's sprite by `scripts/make-icons.py`; rerun it if the sprite changes) and `manifest.webmanifest` (relative URLs, so it follows the base path).
- `src/pwa/` is the offline app: `sw.js` is the service worker template and `integration.mjs` writes it to `dist/sw.js` after the build with a precache list of every file in `dist` and a content hash as its version. `Base.astro` registers it in production only, scoped to the base path.

## Things to know

- **Chapters.** `CHAPTERS` in `data.ts` is the story in order: `city`, `sewer`, `sea`, `island`, `mangrove`. A story run plays one chapter (`run.chapter`; saves from before chapters have none, which means the sewer). Beating the boss of the newest open chapter opens the next (`chapters` in the profile, `chaptersOpen` in `meta.ts`). Endless rolls a chapter at every depth, never the same one twice in a row. An enemy belongs to the chapter in its `chapter` field (none: the sewer). `.ld` carries the class `ld-ch-<chapter>`, which sets the fight scene and the map's colours. Spice unlocks on any boss; the goals `king` and `win` are about the Rat King only. Events, relics and room texts are shared by all chapters, so keep them free of any one place. Enemies stand on the right, so their art should face left.

- **Special encounters.** The Mouse Witch, Lonely Wraith (enemy id `sewer-wraith`, kept for saved runs) and the nap spot kings belong to no one place: they should turn up in every chapter, so keep their names and texts free of sewers. The witch and wraith are events (`EVENTS`, with `guest` for the sprite in the room and `when` for conditions). The wraith's enemy is marked `event` in `ENEMIES`, so it scales like an elite but is never rolled for a room. Fleeing adds the `wraith` suit's ten cards; `liftCurse` removes them as an elite or boss room is entered, and anything that picks from the deck should use `own` or `plainCards` so it skips them. Nap spot kings are `KINGS` in `data.ts`: each turns up at most once per run (`seenKings`, kept through endless depths), and his relic (`gift: true`) carries the stronger Thorn or Iron rule, so those cards are unchanged without it.
- **Theme.** `data-theme` on `<html>` (`light` or `dark`) is set before first paint by the inline script in `Base.astro` (saved choice in `localStorage.theme`, otherwise the system setting); Settings has System / Light / Dark. Every screen of the game is a night scene and looks the same in both themes. The theme colours the boards over it (`.ld-modal`, `.ld-sheet`, `.ld-side`): dark teal felt or cream felt. Scene and boards define the same colour names (`--text`, `--muted`, `--surface`, `--line`, `--accent`, `--hp`, `--blk`, …) in `game.css`, so shared pieces work on both; use those names, not fixed colours, and check new menu pieces in both themes.
- **Full window.** `.ld` is fixed and fills the window; the page itself never scrolls (`index.astro`). Long screens scroll inside themselves (`.ld-map`, `.ld-room-scroll`, the dialogs). `index.astro` sets `--ld-pt` and `--ld-pb` to keep content clear of the notch and the home indicator. In a room, the last `.ld-row` stays pinned to the bottom.
- **Saves.** `localStorage` keys `sunpaw:run`, `sunpaw:stats` (the profile: run counts, best floors, goals done, spice unlocked, last setup) and `sunpaw:settings` (sound). (`sunpaw:focus`, the old full-screen setting, is no longer read.) `engine.ts` migrates old `lantern-deep:*` keys. A saved run is the serialised `Run`, so changing the `Run` shape needs care not to break saves in progress (or a version check that drops them). Nothing leaves the browser.
- **Fonts.** Bagel Fat One for everything the game says loudly (imported by `Sunpaw.tsx`; its Latin file only, since the offline app precaches every built file), Inter for reading text and JetBrains Mono for the shell (imported by `Base.astro`), all self-hosted via Fontsource.
- **Difficulty and unlocks.** Spice levels stack: level n applies every rule from 1 to n (`spicy(run, n)` in `engine.ts`). Beating any boss on the highest unlocked level unlocks the next. Unlocks only add new things; the base game a new player sees stays the same. `migrateProfile` grants goals that older profiles had already earned.
- It must work with touch and mouse, on phone and desktop widths, in both themes.

- **Installable app and offline play.** Sunpaw is its own PWA, scoped to `/sunpaw/`. The ecyzhi.com site has its own service worker with scope `/`, which also covers `/sunpaw` until Sunpaw's worker is installed (the longer scope wins after that). Cache storage is shared by the whole origin: Sunpaw's worker only deletes caches named `sunpaw-*`, and refills its cache when online if anything else cleared it. Navigations are network first, falling back to the saved page offline or after 4 seconds on a slow network.

## Not carried over from the site

Sitemap and canonical URLs. Add them here if needed, keeping the `/sunpaw` base in mind.
