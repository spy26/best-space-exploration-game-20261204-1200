# KEPLER DRIFT: 7 sectors, 6 planets, 3 views, 15 missions, 40 upgrades, 9 crew feats, 3 rivals, 3 derelicts — survey, mine, salvage and decode the 47-second signal before the storm front closes Kepler-442

[![Make the best space exploration game](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/spy26/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/spy26/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An entry for the [make.fun best space exploration game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200): a complete, original space exploration game that plays offline in a desktop browser from its own files.

## The game

You are the captain of **ISV Aurora**, the last survey ship in the Helix Arm. Chart seven sectors of the Kepler-442 system, mine titanium and helium-3, trade at three depots, and decode the 47-second signal from HD-40307g — before the storm front closes the whole arm at 04:12.

Three views of one expedition, one clock, one economy:

- **Star map** — fly between six planets, the asteroid belt, three anomalies, two derelicts, three rival ships, and a lifepod in distress. Thrust, scan, mine, dock, jump, salvage.
- **Orbit** — insertion at the ringed giant. Your call, dead centre: **BURN 120 Δv** or **SLINGSHOT**.
- **Surface** — land the rover MULE-2 on Kepler-442d and Kepler-442e, drill crystal fields under a dusk sky while the dust wall rolls in.
- **Refit + sector chart** — 40 upgrades in four trees, depot price board, galactic codex, feats, and the route planner.

## Systems

- **Exploration + navigation** — fuel and time make every route a decision; the storm clock never stops.
- **Mining + economy** — five resources, three depots with different prices, market events every 75 seconds, a trade ledger.
- **Missions + decisions** — a 15-mission campaign with a distinct objective each, named crew radio, and decisions that change the ending.
- **Survey race + salvage** — three rival surveyors (RSV Kestrel, Lumen, Corrie) fly the same arm on the same clock with live standings; three derelict wrecks can be scanned and salvaged for credits and xenocrystal, at hull risk.
- **Progression** — score, credits, rank (Ensign → Admiral of Kepler), 9 crew feats, 8 challenges, and a post-run review with a letter grade.
- **Audio** — procedural WebAudio: ambient drone, a 72 BPM step sequencer, scan blips, mining thunks, storm alarm, decode arpeggio. No sound files.
- **Tutorial** — mission 1 is guided (thrust, scan, mine, dock, views); the field manual (`?`) covers everything else.

## Controls

| Key | Action |
|---|---|
| Arrows / WASD | Thrust (the ship drifts — brake early) |
| E | Scan the nearest planet or anomaly |
| X (hold) | Mine near a planet or in the belt |
| F | Dock at a depot in range |
| J | Jump to the next sector |
| 1 / 2 | BURN 120 Δv / SLINGSHOT at orbital insertion |
| M | Cycle views (map, orbit, surface, refit, chart) |
| C | Sector chart |
| G | Quicksave · P pause · H mute · R restart · ? help |

## Screenshots

The first screenshot is dense mid-action play on the star map — never a title screen. All four are real renders of the game's own code, staged by an autopilot playing the real rules from a fixed seed (`?shot=play|orbit|surface|end&seed=20261204`).

1. `1-play.jpg` — star map, mid-action: hero ship en route, derelict event card, rival race standings, 6 planets, belt, anomalies, full HUD, discovery log.
2. `2-orbit.jpg` — orbital insertion: ringed giant, BURN vs SLINGSHOT, race ticker, rival standings, five gauges, storm clock.
3. `3-surface.jpg` — surface ops: rover drilling crystals, derelict salvage card, rival rover, Helix-1 outpost, dust wall, O2 and suit bars.
4. `4-end.jpg` — decoded signal, race standings, salvage count, expedition statistics, feats, final log, grade.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` from any static server. No build step, no network request, no external assets.

## Structure

```
game/
  index.html          — canvas + status line
  src/
    main.js           — boot, fixed-step loop, input routing, staging
    config.js         — tuning, palette, keys, balance notes
    random.js         — seeded RNG (mulberry32), sim-time pulses
    data.js           — planets, sectors, depots, missions, upgrades, feats, codex
    dialogue.js       — briefings, debriefs, banter, depot and storm lines
    world.js          — simulation: flight, scanning, mining, trade, storm, missions
    economy.js        — prices, depots, market events, trade ledger
    particles.js      — exhaust, mining chips, sparks, scan rings, storm static
    flight.js         — burn planning, intercepts, slingshots, fuel estimates
    strategy.js       — route planner, arbitrage, refit suggestions
    charts.js         — sector chart view: wheel, price board, codex, feats
    render.js         — shared canvas helpers + star map
    render-orbit.js   — orbit view + decision card
    render-surface.js — surface view + rover
    render-hud.js     — HUD, radio, log, title, refit, end screens
    audio.js          — procedural WebAudio: drone, SFX
    music.js          — step sequencer, progressions, signal motif
    tutorial.js       — guided first flight, hints, FAQ
    achievements.js   — feats, rank ladder, challenges
    save.js           — save slots, autosave, export/import
    stats.js          — career record, run history, efficiency
    logbook.js        — the ship's journal
    review.js         — post-run grade, best decisions, fixes
    options.js        — difficulty, music, accessibility
    names.js          — procedural names for rocks, fields, wrecks
    shots.js          — screenshot staging + autopilot
    version.js        — version, changelog, credits, roadmap
main.ts               — hands game/ + screenshots/ in, writes dossier.json
vendor/makefun-game.ts — the kit library, unchanged
```

## License

SPDX-License-Identifier: MIT — see [LICENSE](LICENSE).
