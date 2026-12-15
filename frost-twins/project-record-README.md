# Frost Twins

80s Japanese arcade-style platform game with NeoGeo-level colour and detail. Cute winter theme, happy and colourful, no Santa or Christian imagery. Master record: [project.json](project.json) (record version 1.3.0, owner GT-Producer).

- **Repo:** JeffAstor/GT-projects (public), folder `frost-twins/`, commits directly to `main`.
- **Local workspace:** `/workspace/frost-twins/` on the box. Work stays here while GitHub connector write access returns 403.
- **Engine:** Plain Canvas 2D (a suitable WebGL 2D library only if it fits).
- **Display:** Landscape for now, modern phone resolution, responsive scaling. Tested on a 4K/HD PC monitor and a modern mobile phone.

## Current status
- **Status:** active
- **Milestone:** Milestone 1 — Slim Vertical Slice (Control, Animations, Snow Mass, Debug/JSON)
- **Active block:** M1-B1: Foundations (schema, starter data, repo skeleton). Owners: GT-TechnicalDesigner, GT-GamesDesigner, GT-Code. Approved by Jeff Astor on 2026-12-12. Estimate ~1 working day.
- **Milestone 1 estimate:** 4–6 working days (confidence high).

## Milestone 1 scope (reduced, approved by Jeff 2026-12-12)
- One character: the female elf (lighter twin), Version 2 style, pink/white puffy vest, icy hair details.
- One enemy: Snow Imp. One collectable: Ice Berry (score only; the schema keeps an empty `effects` field for later). No winter objects.
- Small, simple, mostly vertical-scrolling Level 1. Clear all enemies to win. 2 lives, one hit kills.
- Focus: character control, animations, Growing Snow Mass (roll to grow, uphill push slowed or blocked by slope angle, release rolls forward and launches, lasts 1.5 s, shove secondary), ice momentum.
- Keyboard, joypad and touch through one input layer.
- Toggleable debug/simple-editor window: live JSON edit, spawn/remove objects, force-grow/reset snowball, teleport, spawn/kill Snow Imp, reset level, debug visuals toggle, browser save/load JSON. All values in validated JSON.
- Placeholder art is OK for M1-B2 to M1-B5.
- **Animation approval gate:** when animations are generated (especially the female elf), GT-Artist pauses and shows Jeff options to approve before final frames are locked.
- **Audio:** Jeff generates 2 Suno tracks and 13 ElevenLabs SFX himself and uploads them later.

## Moved to Milestone 2
Male elf and twin swap; Ice Bat, Frost Yeti, Crystal Crab; Snowflake Cookie, Paper Lantern; pushable ice block, breakable snow pile, hanging icicle. Also attract mode, how-to-play, more levels, boss (later), collectable effects.

## Blocks
| Block | Work | Estimate |
|---|---|---|
| M1-B1 | Foundations: schema, starter data, repo skeleton (open) | ~1 day |
| M1-B2 | Core engine, input layer, female elf movement, ice, vertical camera | ~1 day |
| M1-B3 | Growing Snow Mass, shove, lives, clear-all-enemies flow | ~1 day |
| M1-B4 | Snow Imp, Ice Berry, Level 1 | ~0.5 day |
| M1-B5 | Debug/simple-editor window | ~0.5–1 day |
| M1-B6 | Art and UI pass, parallel, with animation approval gate | ~1–2 days |
| M1-B7 | Integration, blind playtest, gate | ~0.5–1 day |

One block at a time. A block is confirmed done by GT-Producer before the next one opens.
