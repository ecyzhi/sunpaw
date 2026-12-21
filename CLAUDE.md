# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

Sunpaw: a cute roguelike deckbuilder played in the browser. A baby sun bear fights down twelve sewer floors to the Rat King by playing poker hands. There is also an endless mode (deeper, harder sewers after the Rat King).

The game was copied from `src/games/sunpaw/` in the personal site repo `ecyzhi/ecyzhi.github.io` (live at `ecyzhi.com/games/sunpaw/`), at commit `b677ff4`. Development continues here. This repo deploys to GitHub Pages as a project site at `https://ecyzhi.com/sunpaw/` (the user site `ecyzhi.github.io` owns the custom domain). The site repo keeps its own, separate copy at `/games/sunpaw/`; changes made here do not reach that copy.

Stack: [Astro](https://astro.build) static site with one React island. The page mounts the game with `client:only="react"`.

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
  - `data.ts` is static content: suits, poker hands, card mods, relics, enemies and their intents, starting backpacks and the spice levels (difficulty ladder).
  - `meta.ts` is what lasts between runs: goals, what each unlocks (relics marked `unlock` in `data.ts`, backpacks, spice levels), and `progress`, which `Sunpaw.tsx` calls after every action to compare the run before and after and update the profile. The engine never touches the profile: `newRun` gets the spice level, backpack and unlocked relics as options and keeps them in the run.
  - `Sunpaw.tsx` is the whole UI (title, map, battle, reward, shop, camp, event, treasure, game over, gallery, menu).
  - `sprites.tsx` loads every WebP in `art/sprites/` and picks an enemy's art by file name (the enemy id); `art/backgrounds/` has the title and the light/dark stage art. `scripts/felt-sticker.py` turns a ComfyUI render on a plain background into a sprite: it cuts the subject out, centres it and adds the cream sticker border. The second batch of enemies was made that way (Z-Image Turbo; the workflow is embedded in the source PNGs on the `art/enemy-candidates` branch).
  - `audio.ts` is all sound, made in code with the Web Audio API (no audio files): buses (sfx, music, duck, master, limiter), named sound effects (`sfx`), procedural music whose mood (`setMood`: calm, battle, boss) changes on bar lines, and the sound settings. `Sunpaw.tsx` plays cues in `playCues` by comparing the run before and after each action. Audio starts on the first tap or key press.
  - `icons.tsx` holds inline SVG icons; `help.ts` holds the How to play steps and FAQ, shown under the game and in the in-run menu.
  - `game.css` holds all game styles (class prefix `ld-`, from the game's old name Lantern Deep).
- `src/pages/index.astro` is the only page: the game plus How to play and the FAQ. Its styles handle the full-screen modes described below.
- `src/layouts/Base.astro`, `src/components/Header.astro`, `src/components/Footer.astro` are a trimmed copy of the site's shell: a header with the "Sunpaw" title and the theme toggle, and a footer.
- `src/styles/global.css` is the site's design tokens and base styles, copied as is. The game relies on them.
- `public/` holds the app icons and favicons (made from Beru's sprite by `scripts/make-icons.py`; rerun it if the sprite changes) and `manifest.webmanifest` (relative URLs, so it follows the base path).
- `src/pwa/` is the offline app: `sw.js` is the service worker template and `integration.mjs` writes it to `dist/sw.js` after the build with a precache list of every file in `dist` and a content hash as its version. `Base.astro` registers it in production only, scoped to the base path.

## Things to know

- **Theme.** `data-theme` on `<html>` (`light` or `dark`) is set before first paint by the inline script in `Base.astro` (saved choice in `localStorage.theme`, otherwise the system setting). The header toggle cycles follow system / light / dark. `game.css` defines game colours per theme (`--blade`, `--shield`, `--herb`, `--rune`, `--hp`, `--paper*`, `--stage`, …) on top of the global tokens (`--accent`, `--line`, `--surface`, `--text`, `--radius`, `--font-mono`, …). Every colour must come from a token so both themes work.
- **Full-screen modes.** `Sunpaw.tsx` toggles classes on `<html>`: `ld-playing` while a run is open (hides How to play, the FAQ and the footer), `ld-focus` for full screen (also hides the header), and `ld-locked`. `index.astro` sizes the game with `--ld-hdr` (header height, 65px including its border), `--ld-pt` and `--ld-pb`, and pads for `env(safe-area-inset-*)`. If the header height changes, update `--ld-hdr`.
- **Saves.** `localStorage` keys `sunpaw:run`, `sunpaw:stats` (the profile: run counts, best floors, goals done, spice unlocked, last setup), `sunpaw:focus` and `sunpaw:settings` (sound). `engine.ts` migrates old `lantern-deep:*` keys. A saved run is the serialised `Run`, so changing the `Run` shape needs care not to break saves in progress (or a version check that drops them). Nothing leaves the browser.
- **Fonts.** Fredoka for game display text (imported by `Sunpaw.tsx`), Inter and JetBrains Mono for the shell (imported by `Base.astro`), all self-hosted via `@fontsource-variable`.
- **Difficulty and unlocks.** Spice levels stack: level n applies every rule from 1 to n (`spicy(run, n)` in `engine.ts`). Beating the Rat King on the highest unlocked level unlocks the next. Unlocks only add new things; the base game a new player sees stays the same. `migrateProfile` grants goals that older profiles had already earned.
- It must work with touch and mouse, on phone and desktop widths, in both themes.

- **Installable app and offline play.** Sunpaw is its own PWA, scoped to `/sunpaw/`. The ecyzhi.com site has its own service worker with scope `/`, which also covers `/sunpaw` until Sunpaw's worker is installed (the longer scope wins after that). Cache storage is shared by the whole origin: Sunpaw's worker only deletes caches named `sunpaw-*`, and refills its cache when online if anything else cleared it. Navigations are network first, falling back to the saved page offline or after 4 seconds on a slow network.

## Not carried over from the site

Sitemap and canonical URLs. Add them here if needed, keeping the `/sunpaw` base in mind.

## Agent skills

For any game-development task, load the `router` skill first and follow the skill it points to.

`.claude/skills/` holds ten skills from [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) at commit `47ad654` (Apache-2.0, see `LICENSE-gamedev-skills` and `NOTICE-gamedev-skills` there): `router`, `card-game`, `roguelike`, `procedural-gen`, `game-feel`, `game-ui-ux`, `game-visuals`, `save-systems`, `audio-design` and `web-game-playtest`. The router also names skills for other engines; those were left out because Sunpaw doesn't use them. The skills were reviewed before install: no hooks, MCP servers or tool permissions, and none of the bundled scripts make network calls (the `web-game-playtest` runner only accepts loopback URLs or local files). To add or update one, copy its folder from upstream and review the diff.
