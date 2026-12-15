# Frost Twins — Implementation Status (GT-Code)

Updated: 2026-12-12 (Europe/London), block **M1-B1 Foundations**. Record: project.json v1.3.0. Local workspace: `/workspace/frost-twins/` (not pushed: connector write to JeffAstor/GT-projects returned 403).

## Files created
- [index.html](/workspace/frost-twins/index.html), [README.md](/workspace/frost-twins/README.md)
- [src/main.js](/workspace/frost-twins/src/main.js)
- [src/core/viewport.js](/workspace/frost-twins/src/core/viewport.js), [schemaValidator.js](/workspace/frost-twins/src/core/schemaValidator.js), [dataLoader.js](/workspace/frost-twins/src/core/dataLoader.js), [canvasRenderer.js](/workspace/frost-twins/src/core/canvasRenderer.js), [selftest.mjs](/workspace/frost-twins/src/core/selftest.mjs)
- M1-B2 placeholders, no behaviour: [gameLoop.js](/workspace/frost-twins/src/engine/gameLoop.js), [inputManager.js](/workspace/frost-twins/src/input/inputManager.js), [levelState.js](/workspace/frost-twins/src/world/levelState.js)

## What was checked
- `node --check` on every JS file: clean.
- `node src/core/selftest.mjs`: 51/51 (all listed schema keywords, HD / 4K / phone / portrait layout maths, loader on synthetic data).
- GT-TechnicalDesigner's files: `tools/validate` exit 0 (5 files, 579 checks). The in-repo validator against the same real data and schemas: 5/5 PASS; deliberately broken copies (string for logicalWidth, unknown key, missing `display`, empty level) are rejected with JSON Pointer paths.
- Headless Chrome with the real data: ALL DATA VALID at 1920x1080, 3840x2160 and 874x402 at DPR 3; portrait 390x844 shows the rotate hint with the canvas scaled inside. Missing, invalid and unparseable data showed MISSING / FAIL / "VALIDATION FAILED" (tested on a scratch copy).

## Open
- Screenshots were from headless Chrome emulation, not a physical phone or a real 4K monitor. GT-Playtester / Jeff to confirm on devices (M1-B7).
- Not pushed to GitHub (403). Needs write access, or a CloudAgent/git push, to commit to main.
- Browser validator ignores `unevaluatedProperties` / `$dynamicRef` (reports a warning); the current schemas do not use them. Cross-file rules stay in `tools/validate`.
- `display.imageSmoothing`, `respectSafeArea` and `scaleMode` from gameplay.json are not applied yet (safe-area is always respected, scale mode is letterbox fit). Wire in M1-B2 if wanted.
- Logical resolution 1280x720 is still to be confirmed by Jeff (project follow-up).
