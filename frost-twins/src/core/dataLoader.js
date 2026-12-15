/**
 * Loads game data files and validates each against its JSON Schema.
 *
 * The manifest below is the single place where data and schema paths are listed. Paths are relative
 * to index.html. Data and schemas are owned by GT-Technical Designer; if a path changes, change it here.
 */
import { validate, formatError } from './schemaValidator.js';

/**
 * @typedef {object} ManifestEntry
 * @property {string} id           short label shown in the status table
 * @property {string} dataPath
 * @property {string} schemaPath
 * @property {boolean} [optional]  a missing file does not block the overall badge (a present file must still pass)
 */

/**
 * Display settings live inside gameplay.json (display.logicalWidth / logicalHeight), as validated by
 * tools/validate, so there is no separate display.json entry. Add one here if that ever changes.
 * @type {ManifestEntry[]}
 */
export const DEFAULT_MANIFEST = [
  { id: 'gameplay',    dataPath: 'data/gameplay.json',         schemaPath: 'data/schema/gameplay.schema.json' },
  { id: 'enemies',     dataPath: 'data/enemies.json',          schemaPath: 'data/schema/enemies.schema.json' },
  { id: 'collectables', dataPath: 'data/collectables.json',    schemaPath: 'data/schema/collectables.schema.json' },
  { id: 'input',       dataPath: 'data/input.json',            schemaPath: 'data/schema/input.schema.json' },
  { id: 'level_01',    dataPath: 'data/levels/level_01.json',  schemaPath: 'data/schema/level.schema.json' },
];

/**
 * @typedef {'pass'|'fail'|'missing'} FileStatus
 * @typedef {object} FileResult
 * @property {string} id
 * @property {string} dataPath
 * @property {string} schemaPath
 * @property {boolean} optional
 * @property {FileStatus} status
 * @property {string[]} errors   human-readable lines (load, parse or validation problems)
 * @property {any} data          parsed JSON (null if it did not load)
 * @property {any} schema        parsed schema (null if it did not load)
 */

async function fetchJson(url, fetchImpl) {
  let res;
  try {
    res = await fetchImpl(url, { cache: 'no-store' });
  } catch (e) {
    return { kind: 'error', message: 'request failed: ' + (e && e.message ? e.message : e) };
  }
  if (res.status === 404) return { kind: 'missing' };
  if (!res.ok) return { kind: 'error', message: 'HTTP ' + res.status + ' for ' + url };
  let text;
  try { text = await res.text(); } catch (e) { return { kind: 'error', message: 'could not read ' + url }; }
  try { return { kind: 'ok', json: JSON.parse(text) }; }
  catch (e) { return { kind: 'error', message: 'invalid JSON in ' + url + ': ' + e.message }; }
}

/**
 * Load every manifest entry and validate it.
 * @param {object} [o]
 * @param {ManifestEntry[]} [o.manifest]
 * @param {string} [o.baseUrl]  prefix for all paths (default: relative to the page)
 * @param {typeof fetch} [o.fetch]
 * @returns {Promise<{ files: FileResult[], overall: 'valid'|'invalid'|'incomplete', counts: {pass:number,fail:number,missing:number,total:number}, byId: Record<string, FileResult> }>}
 */
export async function loadAll({ manifest = DEFAULT_MANIFEST, baseUrl = '', fetch: fetchImpl = globalThis.fetch } = {}) {
  const loaded = await Promise.all(manifest.map(async (m) => ({
    m,
    data: await fetchJson(baseUrl + m.dataPath, fetchImpl),
    schema: await fetchJson(baseUrl + m.schemaPath, fetchImpl),
  })));

  // Registry so schemas can $ref each other by file name or $id.
  const registry = {};
  for (const { m, schema } of loaded) if (schema.kind === 'ok') registry[m.schemaPath.split('/').pop()] = schema.json;

  /** @type {FileResult[]} */
  const files = loaded.map(({ m, data, schema }) => {
    const r = {
      id: m.id, dataPath: m.dataPath, schemaPath: m.schemaPath, optional: !!m.optional,
      status: /** @type {FileStatus} */ ('fail'), errors: [],
      data: data.kind === 'ok' ? data.json : null,
      schema: schema.kind === 'ok' ? schema.json : null,
    };
    if (data.kind === 'missing') { r.status = 'missing'; r.errors.push('data file not found: ' + m.dataPath); }
    else if (data.kind === 'error') r.errors.push(data.message);
    if (schema.kind === 'missing') { if (r.status !== 'missing') r.status = 'missing'; r.errors.push('schema file not found: ' + m.schemaPath); }
    else if (schema.kind === 'error') r.errors.push(schema.message);
    if (data.kind === 'ok' && schema.kind === 'ok') {
      const v = validate(schema.json, data.json, { schemas: registry });
      if (v.valid) r.status = 'pass';
      else r.errors.push(...v.errors.map(formatError));
      if (v.warnings.length) r.errors.push(...v.warnings.map((w) => 'warning: ' + w));
    }
    return r;
  });

  const counts = { pass: 0, fail: 0, missing: 0, total: files.length };
  for (const f of files) counts[f.status]++;
  const blockingMissing = files.some((f) => f.status === 'missing' && !f.optional);
  const anyFail = files.some((f) => f.status === 'fail');
  const overall = anyFail ? 'invalid' : blockingMissing ? 'incomplete' : 'valid';
  return { files, overall, counts, byId: Object.fromEntries(files.map((f) => [f.id, f])) };
}
