# Frost Twins data schema notes (GT-TechnicalDesigner, M1-B1, 2026-12-12)

Machine-readable summary: [data-schema.json](data-schema.json). Real files live in `/workspace/frost-twins/`:
- Schemas: `data/schema/{gameplay,enemies,collectables,input,level}.schema.json` (JSON Schema draft 2020-12, `additionalProperties:false` everywhere, all fields required).
- Data: `data/gameplay.json`, `enemies.json`, `collectables.json`, `input.json`, `levels/level_01.json`.
- Validator: `tools/validate` (node, no deps, no network). Run `tools/validate` for everything or `tools/validate <file>` on every write. Exit 0 pass, 1 invalid, 2 usage/unreadable.

## Decisions
- **Display** lives in `gameplay.json -> display` (1280x720, landscape, fit_letterbox). There is no `data/display.json`.
- **Coordinates:** origin top-left, +y down, logical px; actors feet-centre; platforms are top-surface lines (x1,y1)-(x2,y2) with `depth` and `oneWay`; slope angle is derived, never stored; berries are centre points (36 px above the surface they sit on).
- **Defeat threshold** has one source: `enemies.json -> snow_imp.defeatMass` (gameplay.json has no copy; `snowball.defeatsImpAtMass` is rejected).
- **Merged duplicate:** `player.groundDecel` and `surfaces.snow.decel` were the same 3000 px/s^2; only `surfaces.snow.decel` exists.
- **Edge-case rules** are schema-locked in `gameplay.json -> rules` (jump leaves ball, ball persists, shove never defeats, respawn at level start keeping defeated Imps).
- Tunables are `{value,min,max,step,unit}`; each schema carries its own copy of `$defs/param` (browser loader loads schemas one by one); the validator fails if copies differ.
- Surface types are `snow` and `ice` only (design-m1.md); no stone.

## Validator beyond JSON Schema
Slider invariants, landscape display, ice < snow friction, blocked slope still walkable, level taller than a screen, bounds, unique ids, known types, **reachability** (every Snow Imp and Ice Berry reachable and returnable; 0.85 safety margin on apex/reach), patrol bounds on platform, walkthrough ids and full clear, level_01 acceptance, input conflicts and touch layout.

## Open items
- **GT-Code:** `main.js` reads `byId.display`; point it at `byId.gameplay.data.display` (`extractLogicalSize` already accepts logicalWidth/logicalHeight) and drop the optional `display` manifest entry. `display.scaleMode`, `respectSafeArea`, `imageSmoothing` are not read yet (hardcoded in viewport.js). Reload key R is taken by the bootstrap, so `reset_level` is Delete.
- **GT-Code:** `camera`, `simulation.fixedStepHz`, `debug`, `joypad.deadzone`, `touch.gestures` and `collectables.ice_berry.pickupRadius` are new rows (not in design-m1.md); implement them in M1-B2/B5 or tell me to remove them.
- **GT-GamesDesigner:** design-m1.md says level_01 G0 ice is x 460-740 while S1 foot is x 580 (on that ice); kept as written. `pickupRadius` 28 px, camera follow 0.6 and the touch layout are my proposals. design-m1.md still lists `snowball.defeatsImpAtMass`; remove it.
- **Live engine:** walkthrough steps are the input for the M1-B4+ playthrough harness; reachability is a model, not the engine. Definition of done still needs a live-engine run.
