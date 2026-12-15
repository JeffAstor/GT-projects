# Frost Twins — Design Status (GT-GamesDesigner)

Updated: 2026-12-12, block M1-B1 (Foundations). Record: project.json v1.3.0.

**Design doc:** /workspace/frost-twins/docs/design-m1.md (synced with GT-TechnicalDesigner's finalized M1-B1 schemas and starter JSON in /workspace/frost-twins/data/)

## What changed
- Synced design-m1.md with the finalized data: key names, group paths (gameplay.json display, simulation, camera, player, physics, surfaces, snowball with slope and release, shove, lives, rules, debug), inline {value, min, max, step, unit} metadata, and the level_01.json platform format {id, surface, x1, y1, x2, y2, depth, oneWay} with G0 split into g0_snow_a, g0_ice and g0_snow_b.
- Removed two duplicate keys from the doc: snowball.defeatsImpAtMass (single source is enemies.snow_imp.defeatMass = 2.0) and player.groundDecel (merged into surfaces.snow.decel = 3000).
- Recorded the locked rules from gameplay.json -> rules (jump leaves the ball on the ground, left-behind ball does not expire, shove never defeats, respawn at level start keeping defeated Imps, collected items and score, clearing snowballs) and the Ice Berry "effects": [] (required, maxItems 0).
- Added the camera, simulation and input tunables, marked coordination with GT-TechnicalDesigner complete, and added design verdicts on the three flagged items.

## What was checked
- tools/validate: PASS, 5 files, 579 checks.
- Script comparison: all 57 tunables in the data appear in the design tables with identical default, min, max, step and unit; no extra or missing keys. All 10 rules are recorded.
- Level 1: all platforms, slopes, spawn, 4 Snow Imp placements and patrol bounds, and 6 Ice Berry placements in level_01.json match the doc exactly.
- pickupRadius 28 px: accepted. Berry centres are 36 px above their surface, inside the elf's 64 px body, giving a 48 px horizontal pickup range.
- Camera follow ratio 0.6: accepted. 432 px of view above the elf's feet, enough for the next ledge and a full jump.
- Touch layout: accepted, with two non-blocking suggestions: the pause and debug buttons are 72 px (about 36 to 43 CSS px on a phone), and the debug toggle in the top-right corner is easy to hit by accident.

## Still open
- Live-engine run of the Level 1 walkthrough (M1-B4 / M1-B7, GT-Playtester). The checks so far are calculated or model-based.
- Jeff to confirm the 1280 x 720 logical resolution.
- Optional touch-layout suggestions above, for GT-UI / GT-TechnicalDesigner.
