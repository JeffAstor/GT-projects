/**
 * Self-test for schemaValidator.js, viewport.js layout maths and dataLoader.js (synthetic in-memory data).
 * Run: node src/core/selftest.mjs   (exit code 0 = all passed)
 */
import { validate } from './schemaValidator.js';
import { computeLayout, extractLogicalSize } from './viewport.js';
import { loadAll } from './dataLoader.js';

let failed = 0;
let total = 0;
function t(name, cond) { total++; if (!cond) { failed++; console.log('FAIL', name); } }
const ok = (s, d, o) => validate(s, d, o).valid;

// type / enum / const
t('type string ok', ok({ type: 'string' }, 'a'));
t('type string bad', !ok({ type: 'string' }, 1));
t('integer 2.5 bad', !ok({ type: 'integer' }, 2.5));
t('integer 2.0 ok', ok({ type: 'integer' }, 2));
t('type array', ok({ type: ['string', 'null'] }, null) && !ok({ type: ['string', 'null'] }, 3));
t('enum', ok({ enum: ['a', { x: 1 }] }, { x: 1 }) && !ok({ enum: ['a'] }, 'b'));
t('const', ok({ const: [1, 2] }, [1, 2]) && !ok({ const: [1, 2] }, [2, 1]));
// numbers
t('min/max', ok({ minimum: 0, maximum: 10 }, 10) && !ok({ minimum: 0 }, -1) && !ok({ maximum: 10 }, 11));
t('exclusive (2020)', !ok({ exclusiveMinimum: 0 }, 0) && ok({ exclusiveMinimum: 0 }, 0.1) && !ok({ exclusiveMaximum: 5 }, 5));
t('exclusive (draft-04 bool)', !ok({ minimum: 0, exclusiveMinimum: true }, 0));
t('multipleOf', ok({ multipleOf: 0.1 }, 0.3) && !ok({ multipleOf: 2 }, 3));
// strings
t('length', ok({ minLength: 2, maxLength: 3 }, 'abc') && !ok({ minLength: 2 }, 'a') && !ok({ maxLength: 1 }, 'ab'));
t('pattern', ok({ pattern: '^a+$' }, 'aaa') && !ok({ pattern: '^a+$' }, 'b'));
// arrays
t('items/min/max', ok({ items: { type: 'number' }, minItems: 1, maxItems: 2 }, [1]) && !ok({ items: { type: 'number' } }, [1, 'x']) && !ok({ minItems: 1 }, []) && !ok({ maxItems: 1 }, [1, 2]));
t('uniqueItems', !ok({ uniqueItems: true }, [1, 2, 1]) && ok({ uniqueItems: true }, [{ a: 1 }, { a: 2 }]));
t('prefixItems + items', ok({ prefixItems: [{ type: 'string' }], items: { type: 'number' } }, ['a', 1, 2]) && !ok({ prefixItems: [{ type: 'string' }], items: { type: 'number' } }, ['a', 'b']));
t('draft-07 tuple + additionalItems', !ok({ items: [{ type: 'string' }], additionalItems: false }, ['a', 1]));
t('contains', ok({ contains: { const: 2 }, minContains: 1, maxContains: 1 }, [1, 2]) && !ok({ contains: { const: 2 } }, [1]));
// objects
const objS = { type: 'object', required: ['a'], properties: { a: { type: 'integer' } }, additionalProperties: false };
t('object ok', ok(objS, { a: 1 }));
t('required', !ok(objS, {}));
t('additionalProperties false', !ok(objS, { a: 1, b: 2 }));
t('additionalProperties schema', !ok({ additionalProperties: { type: 'number' } }, { x: 'no' }));
t('patternProperties', !ok({ patternProperties: { '^n_': { type: 'number' } }, additionalProperties: false }, { n_a: 'x' }) && ok({ patternProperties: { '^n_': { type: 'number' } }, additionalProperties: false }, { n_a: 1 }));
t('propertyNames', !ok({ propertyNames: { pattern: '^[a-z]+$' } }, { A: 1 }));
t('dependentRequired', !ok({ dependentRequired: { a: ['b'] } }, { a: 1 }));
// combinators
t('allOf', !ok({ allOf: [{ type: 'number' }, { minimum: 5 }] }, 3));
t('anyOf', ok({ anyOf: [{ type: 'string' }, { type: 'number' }] }, 1) && !ok({ anyOf: [{ type: 'string' }] }, 1));
t('oneOf', ok({ oneOf: [{ type: 'string' }, { type: 'number' }] }, 1) && !ok({ oneOf: [{ type: 'number' }, { minimum: 0 }] }, 1));
t('not', !ok({ not: { type: 'string' } }, 'x') && ok({ not: { type: 'string' } }, 1));
t('if/then/else', !ok({ if: { properties: { k: { const: 1 } } }, then: { required: ['a'] }, else: { required: ['b'] } }, { k: 1 }) && ok({ if: { properties: { k: { const: 1 } } }, then: { required: ['a'] }, else: { required: ['b'] } }, { k: 2, b: 1 }));
t('boolean schemas', ok(true, 1) && !ok(false, 1) && !ok({ properties: { a: false } }, { a: 1 }));
// refs
const refS = { $defs: { pos: { type: 'number', exclusiveMinimum: 0 } }, definitions: { s: { type: 'string' } }, type: 'object', properties: { a: { $ref: '#/$defs/pos' }, b: { $ref: '#/definitions/s' }, c: { $ref: '#' } } };
t('$ref $defs/definitions', ok(refS, { a: 1, b: 'x' }) && !ok(refS, { a: 0 }) && !ok(refS, { b: 1 }));
t('$ref recursive root', !ok(refS, { c: { a: -1 } }));
t('$ref unresolved is an error', !ok({ $ref: '#/nope' }, 1));
t('$ref cross-document', ok({ $ref: 'common.schema.json#/$defs/n' }, 3, { schemas: { 'common.schema.json': { $defs: { n: { type: 'number' } } } } }) && !ok({ $ref: 'common.schema.json#/$defs/n' }, 'x', { schemas: { 'common.schema.json': { $defs: { n: { type: 'number' } } } } }));
t('$anchor', !ok({ $defs: { a: { $anchor: 'num', type: 'number' } }, $ref: '#num' }, 'x'));
t('circular $ref bounded', !ok({ $ref: '#' }, 1, { maxDepth: 10 }));
t('unsupported keyword warns', validate({ unevaluatedProperties: false }, {}).warnings.length === 1);
// error shape
const e = validate({ type: 'object', properties: { 'a/b': { type: 'array', items: { type: 'integer' } } } }, { 'a/b': [1, 'x'] }).errors[0];
t('pointer path with escaping', e && e.path === '/a~1b/1' && e.keyword === 'type' && /integer/.test(e.message));

// viewport maths: HD, 4K, phone, portrait
const hd = computeLayout({ viewportWidth: 1920, viewportHeight: 1080, dpr: 1, logicalWidth: 1280, logicalHeight: 720 });
t('HD exact fit', hd.scale === 1.5 && hd.fitRect.x === 0 && hd.fitRect.y === 0 && hd.backingWidth === 1920);
const uhd = computeLayout({ viewportWidth: 3840, viewportHeight: 2160, dpr: 1, logicalWidth: 1280, logicalHeight: 720 });
t('4K scale 3', uhd.scale === 3 && uhd.isLandscape);
const phone = computeLayout({ viewportWidth: 874, viewportHeight: 402, dpr: 3, logicalWidth: 1280, logicalHeight: 720, insets: { top: 0, bottom: 21, left: 62, right: 62 } });
t('phone fits in safe area', phone.fitRect.x >= 62 && phone.fitRect.x + phone.fitRect.width <= 874 - 62 + 1e-6 && phone.fitRect.y + phone.fitRect.height <= 402 - 21 + 1e-6 && phone.backingWidth === 2622);
const por = computeLayout({ viewportWidth: 390, viewportHeight: 844, dpr: 3, logicalWidth: 1280, logicalHeight: 720 });
t('portrait: flagged, still fits width', !por.isLandscape && Math.abs(por.fitRect.width - 390) < 1e-6 && por.fitRect.y > 0);
const huge = computeLayout({ viewportWidth: 7680, viewportHeight: 4320, dpr: 2, logicalWidth: 1280, logicalHeight: 720 });
t('backing store capped', huge.backingWidth <= 8192 && huge.dpr < 2);
t('extractLogicalSize logicalWidth keys', extractLogicalSize({ logicalWidth: 2400, logicalHeight: 1080 }).width === 2400);
t('extractLogicalSize', extractLogicalSize({ logical: { width: 1600, height: 720 } }).width === 1600 && extractLogicalSize({ width: 2, height: 1 }).height === 1 && extractLogicalSize({}) === null);

// dataLoader with a synthetic in-memory "server"
const files = {
  'data/a.json': { n: 1 }, 'data/b.json': { n: 'bad' },
  'data/schema/a.schema.json': { type: 'object', required: ['n'], properties: { n: { type: 'integer' } } },
  'data/schema/b.schema.json': { type: 'object', required: ['n'], properties: { n: { type: 'integer' } } },
  'data/schema/c.schema.json': { type: 'object' },
};
const fakeFetch = async (url) => {
  const clean = url.replace(/^\.?\//, '');
  if (clean === 'data/broken.json') return { status: 200, ok: true, text: async () => '{nope' };
  if (!(clean in files)) return { status: 404, ok: false, text: async () => '' };
  return { status: 200, ok: true, text: async () => JSON.stringify(files[clean]) };
};
const manifest = [
  { id: 'a', dataPath: 'data/a.json', schemaPath: 'data/schema/a.schema.json' },
  { id: 'b', dataPath: 'data/b.json', schemaPath: 'data/schema/b.schema.json' },
  { id: 'c', dataPath: 'data/c.json', schemaPath: 'data/schema/c.schema.json' },
  { id: 'd', dataPath: 'data/broken.json', schemaPath: 'data/schema/c.schema.json' },
  { id: 'e', dataPath: 'data/e.json', schemaPath: 'data/schema/c.schema.json', optional: true },
];
const res = await loadAll({ manifest, fetch: fakeFetch });
t('loader statuses', res.byId.a.status === 'pass' && res.byId.b.status === 'fail' && res.byId.c.status === 'missing' && res.byId.d.status === 'fail' && res.byId.e.status === 'missing');
t('loader error detail', /\/n: must be integer/.test(res.byId.b.errors[0]) && /invalid JSON/.test(res.byId.d.errors[0]));
t('loader overall invalid', res.overall === 'invalid');
const good = await loadAll({ manifest: [manifest[0], manifest[4]], fetch: fakeFetch });
t('loader overall valid (optional missing ok)', good.overall === 'valid');
const incomplete = await loadAll({ manifest: [manifest[0], manifest[2]], fetch: fakeFetch });
t('loader overall incomplete', incomplete.overall === 'incomplete');

console.log(total - failed + '/' + total + ' checks passed');
process.exit(failed ? 1 : 0);
