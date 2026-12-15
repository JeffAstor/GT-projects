# Frost Twins

80s arcade-style winter platformer. Plain Canvas 2D, landscape, zero dependencies (ES modules, no build step).

- **Local workspace:** `/workspace/frost-twins/` on the box.
- **Repo target:** `JeffAstor/GT-projects`, folder `frost-twins/`, commits go directly to `main`. **Status:** not pushed yet. The GitHub connector write returned 403 earlier, so all M1-B1 files live only in the local workspace until write access is enabled.
- **Master record:** `/workspace/projects/frost-twins/project.json` (owned by GT-Producer).

## Run the game locally

Browsers block ES modules and `fetch` on `file://`, so serve the folder over HTTP:

```sh
cd /workspace/frost-twins
python3 -m http.server 8000
```

Open http://localhost:8000/ (any static server works). Landscape is the target; in portrait the game stays scaled inside the screen and shows a "rotate your device" hint. On a phone, open `http://<box-or-pc-ip>:8000/` on the same network.

M1-B1 shows a bootstrap screen: viewport and scaling telemetry, a PASS / FAIL / MISSING row per data file, and a green **ALL DATA VALID** badge only when every data file loads and passes its schema. Press **R** to reload and re-validate after editing a data file. A machine-readable summary is in `window.__frostTwinsStatus` and `<html data-validation="valid|invalid|incomplete">`.

## Validate the data

Command line (owner: GT-TechnicalDesigner, needs Node 18+):

```sh
cd /workspace/frost-twins
./tools/validate                      # every file under data/
./tools/validate data/gameplay.json   # one file (run this on every write)
```

Exit code 0 = valid, 1 = validation errors, 2 = usage or unreadable/bad JSON. It also runs cross-file checks (for example level reachability).

In the browser, `src/core/schemaValidator.js` validates each file against `data/schema/*.schema.json` (draft 2020-12 core keywords, draft-07 compatible). It does not do the cross-file checks; `tools/validate` remains the authority.

Code self-test (validator keywords, viewport maths for HD / 4K / phone / portrait, loader behaviour on synthetic in-memory data; no files read or written):

```sh
node src/core/selftest.mjs
```

## Layout

```
index.html                 full-viewport canvas, safe-area probe, portrait rotate hint
src/main.js                wires viewport + data loader + renderer
src/core/viewport.js       logical-resolution letterbox fit, devicePixelRatio, resize, safe-area insets
src/core/schemaValidator.js  JSON Schema validator -> { valid, errors[{path, message, ...}], warnings }
src/core/dataLoader.js     manifest of data/schema path pairs; fetch, parse, validate
src/core/canvasRenderer.js M1-B1 status screen drawn in logical coordinates
src/core/selftest.mjs      Node self-test
src/engine/gameLoop.js     M1-B2 placeholder (no behaviour)
src/input/inputManager.js  M1-B2 placeholder (no behaviour)
src/world/levelState.js    M1-B2 placeholder (no behaviour)
data/, data/schema/        game data and JSON Schemas (GT-TechnicalDesigner)
tools/validate             command line validator (GT-TechnicalDesigner)
docs/                      design docs (GT-GamesDesigner)
```

## Display

The logical resolution is read from `data/gameplay.json` `display.logicalWidth` / `display.logicalHeight` (currently 1280 x 720); 1280 x 720 is only a fallback until that file has loaded. The canvas covers the whole viewport; the logical area is scaled uniformly to fit inside the device safe area (letterboxed), and the backing store follows `devicePixelRatio` so it stays sharp on HD, 4K and phone screens.

## Adding or moving a data file

Edit `DEFAULT_MANIFEST` in `src/core/dataLoader.js` (one line per data/schema pair).
