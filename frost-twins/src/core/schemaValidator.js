/**
 * Self-contained JSON Schema validator (plain JS, zero dependencies, runs in browser and Node).
 *
 * Supported keywords (draft-07 and draft 2020-12 core):
 *   $ref (local "#", "#/json/pointer", "#anchor", and cross-document via options.schemas),
 *   $defs / definitions, $id, $anchor, type, enum, const,
 *   properties, required, additionalProperties, patternProperties, propertyNames,
 *   minProperties, maxProperties, dependentRequired, dependentSchemas, dependencies,
 *   items (schema or draft-07 tuple array), prefixItems, additionalItems, contains,
 *   minContains, maxContains, minItems, maxItems, uniqueItems,
 *   minimum, maximum, exclusiveMinimum, exclusiveMaximum (number form and draft-04/07 boolean form),
 *   multipleOf, minLength, maxLength, pattern,
 *   allOf, anyOf, oneOf, not, if / then / else, boolean schemas.
 * Annotation-only keywords (title, description, default, examples, $comment, format, ...) are ignored.
 * Not supported (reported in result.warnings, never silently passed): unevaluatedProperties,
 * unevaluatedItems, $dynamicRef, $recursiveRef.
 *
 * Note: $ref siblings are always evaluated (2019-09/2020-12 behaviour), also for draft-07 schemas.
 */

const UNSUPPORTED = ['unevaluatedProperties', 'unevaluatedItems', '$dynamicRef', '$recursiveRef'];

/**
 * @typedef {{ path: string, schemaPath: string, keyword: string, message: string, params?: object }} ValidationError
 * @typedef {{ valid: boolean, errors: ValidationError[], warnings: string[] }} ValidationResult
 */

/** Escape one reference token for a JSON Pointer. */
export function escapePointerToken(t) {
  return String(t).replace(/~/g, '~0').replace(/\//g, '~1');
}

/** Resolve a JSON Pointer against a value; returns undefined if absent. */
export function resolvePointer(root, pointer) {
  if (pointer === '' || pointer === '#') return root;
  const tokens = pointer.replace(/^#/, '').split('/').slice(1)
    .map((t) => decodeURIComponent(t).replace(/~1/g, '/').replace(/~0/g, '~'));
  let cur = root;
  for (const t of tokens) {
    if (cur === null || typeof cur !== 'object' || !(t in cur)) return undefined;
    cur = cur[t];
  }
  return cur;
}

function jsonType(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  return typeof v; // boolean, number, string, object
}

function matchesType(t, v) {
  switch (t) {
    case 'integer': return typeof v === 'number' && Number.isFinite(v) && Number.isInteger(v);
    case 'number': return typeof v === 'number' && Number.isFinite(v);
    case 'null': return v === null;
    case 'array': return Array.isArray(v);
    case 'object': return v !== null && typeof v === 'object' && !Array.isArray(v);
    case 'string': case 'boolean': return typeof v === t;
    default: return false;
  }
}

export function deepEqual(a, b) {
  if (a === b) return true;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    return a.length === b.length && a.every((x, i) => deepEqual(x, b[i]));
  }
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => Object.prototype.hasOwnProperty.call(b, k) && deepEqual(a[k], b[k]));
}

const regexCache = new Map();
function getRegex(pattern) {
  let re = regexCache.get(pattern);
  if (!re) {
    try { re = new RegExp(pattern, 'u'); } catch { re = new RegExp(pattern); }
    regexCache.set(pattern, re);
  }
  return re;
}

function isMultiple(value, divisor) {
  if (!(divisor > 0)) return true;
  const q = value / divisor;
  if (Number.isInteger(q)) return true;
  // Tolerate binary floating point noise (e.g. 0.3 / 0.1).
  return Math.abs(q - Math.round(q)) < 1e-9 * Math.max(1, Math.abs(q));
}

function short(v) {
  let s;
  try { s = JSON.stringify(v); } catch { s = String(v); }
  if (s === undefined) s = String(v);
  return s.length > 60 ? s.slice(0, 57) + '...' : s;
}

function baseName(id) {
  return String(id).split('#')[0].split('?')[0].split('/').pop();
}

/** Find a $anchor (or draft-07 "$id": "#name") inside a schema document. */
function findAnchor(node, name, seen = new Set()) {
  if (!node || typeof node !== 'object' || seen.has(node)) return undefined;
  seen.add(node);
  if (node.$anchor === name || node.$id === '#' + name) return node;
  for (const v of Object.values(node)) {
    const r = findAnchor(v, name, seen);
    if (r !== undefined) return r;
  }
  return undefined;
}

function buildRegistry(schemas, root) {
  const byKey = new Map();
  const add = (key, schema) => { if (key) byKey.set(key, schema); };
  const addSchema = (key, schema) => {
    if (!schema || typeof schema !== 'object') return;
    add(key, schema);
    if (key) add(baseName(key), schema);
    if (typeof schema.$id === 'string') { add(schema.$id.split('#')[0], schema); add(baseName(schema.$id), schema); }
  };
  if (schemas) {
    const entries = schemas instanceof Map ? [...schemas.entries()] : Array.isArray(schemas)
      ? schemas.map((s) => [s && s.$id, s]) : Object.entries(schemas);
    for (const [k, s] of entries) addSchema(k, s);
  }
  if (root && typeof root === 'object' && typeof root.$id === 'string') addSchema(root.$id, root);
  return byKey;
}

function resolveRef(ref, doc, ctx) {
  const hashAt = ref.indexOf('#');
  const base = hashAt === -1 ? ref : ref.slice(0, hashAt);
  const frag = hashAt === -1 ? '' : ref.slice(hashAt + 1);
  let target = doc;
  if (base) {
    target = ctx.registry.get(base) ?? ctx.registry.get(baseName(base));
    if (target === undefined && typeof doc.$id === 'string') {
      try {
        const abs = new URL(base, doc.$id).href;
        target = ctx.registry.get(abs) ?? ctx.registry.get(baseName(abs));
      } catch { /* $id is not an absolute URL; ignore */ }
    }
    if (target === undefined) return { error: 'cannot resolve $ref "' + ref + '" (schema "' + base + '" not provided)' };
  }
  let node;
  if (frag === '') node = target;
  else if (frag.startsWith('/')) node = resolvePointer(target, '#' + frag);
  else node = findAnchor(target, decodeURIComponent(frag));
  if (node === undefined) return { error: 'cannot resolve $ref "' + ref + '"' };
  return { node, doc: target };
}

function check(ctx, schema, data, path, spath, errors, doc, depth) {
  if (schema === true || schema === undefined) return;
  if (schema === false) {
    errors.push({ path, schemaPath: spath, keyword: 'false', message: 'no value is allowed here' });
    return;
  }
  if (schema === null || typeof schema !== 'object') return;
  if (depth > ctx.maxDepth) {
    errors.push({ path, schemaPath: spath, keyword: '$ref', message: 'schema recursion too deep (circular $ref?)' });
    return;
  }
  for (const k of UNSUPPORTED) if (k in schema) ctx.warnings.add('keyword "' + k + '" is not supported and was not enforced');

  const err = (keyword, message, params) => errors.push({ path, schemaPath: spath + '/' + keyword, keyword, message, params });
  const sub = (s, d, p, sp, errs = errors) => check(ctx, s, d, p, sp, errs, doc, depth + 1);
  const subErrors = (s, d, p, sp, nd = doc) => { const e = []; check(ctx, s, d, p, sp, e, nd, depth + 1); return e; };

  // ---- $ref
  if (typeof schema.$ref === 'string') {
    const r = resolveRef(schema.$ref, doc, ctx);
    if (r.error) err('$ref', r.error);
    else check(ctx, r.node, data, path, spath + '/$ref', errors, r.doc, depth + 1);
  }

  // ---- generic
  if (schema.type !== undefined) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!types.some((t) => matchesType(t, data))) {
      err('type', 'must be ' + types.join(' or ') + ' (got ' + jsonType(data) + ')', { expected: types });
    }
  }
  if (schema.enum !== undefined && Array.isArray(schema.enum) && !schema.enum.some((e) => deepEqual(e, data))) {
    err('enum', 'must be one of: ' + schema.enum.map(short).join(', ') + ' (got ' + short(data) + ')', { allowed: schema.enum });
  }
  if ('const' in schema && !deepEqual(schema.const, data)) {
    err('const', 'must equal ' + short(schema.const) + ' (got ' + short(data) + ')', { expected: schema.const });
  }

  // ---- numbers
  if (typeof data === 'number') {
    if (typeof schema.minimum === 'number') {
      if (schema.exclusiveMinimum === true) { if (!(data > schema.minimum)) err('exclusiveMinimum', 'must be > ' + schema.minimum + ' (got ' + data + ')'); }
      else if (data < schema.minimum) err('minimum', 'must be >= ' + schema.minimum + ' (got ' + data + ')');
    }
    if (typeof schema.maximum === 'number') {
      if (schema.exclusiveMaximum === true) { if (!(data < schema.maximum)) err('exclusiveMaximum', 'must be < ' + schema.maximum + ' (got ' + data + ')'); }
      else if (data > schema.maximum) err('maximum', 'must be <= ' + schema.maximum + ' (got ' + data + ')');
    }
    if (typeof schema.exclusiveMinimum === 'number' && !(data > schema.exclusiveMinimum)) err('exclusiveMinimum', 'must be > ' + schema.exclusiveMinimum + ' (got ' + data + ')');
    if (typeof schema.exclusiveMaximum === 'number' && !(data < schema.exclusiveMaximum)) err('exclusiveMaximum', 'must be < ' + schema.exclusiveMaximum + ' (got ' + data + ')');
    if (typeof schema.multipleOf === 'number' && !isMultiple(data, schema.multipleOf)) err('multipleOf', 'must be a multiple of ' + schema.multipleOf + ' (got ' + data + ')');
  }

  // ---- strings
  if (typeof data === 'string') {
    const len = [...data].length; // code points
    if (typeof schema.minLength === 'number' && len < schema.minLength) err('minLength', 'must be at least ' + schema.minLength + ' characters (got ' + len + ')');
    if (typeof schema.maxLength === 'number' && len > schema.maxLength) err('maxLength', 'must be at most ' + schema.maxLength + ' characters (got ' + len + ')');
    if (typeof schema.pattern === 'string' && !getRegex(schema.pattern).test(data)) err('pattern', 'must match pattern ' + schema.pattern + ' (got ' + short(data) + ')');
  }

  // ---- arrays
  if (Array.isArray(data)) {
    if (typeof schema.minItems === 'number' && data.length < schema.minItems) err('minItems', 'must have at least ' + schema.minItems + ' items (got ' + data.length + ')');
    if (typeof schema.maxItems === 'number' && data.length > schema.maxItems) err('maxItems', 'must have at most ' + schema.maxItems + ' items (got ' + data.length + ')');
    if (schema.uniqueItems === true) {
      outer: for (let i = 0; i < data.length; i++) {
        for (let j = 0; j < i; j++) {
          if (deepEqual(data[i], data[j])) { err('uniqueItems', 'items must be unique (items ' + j + ' and ' + i + ' are equal)', { i: j, j: i }); break outer; }
        }
      }
    }
    let start = 0;
    if (Array.isArray(schema.prefixItems)) {
      start = schema.prefixItems.length;
      schema.prefixItems.forEach((s, i) => { if (i < data.length) sub(s, data[i], path + '/' + i, spath + '/prefixItems/' + i); });
    }
    if (Array.isArray(schema.items)) { // draft-07 tuple form
      schema.items.forEach((s, i) => { if (i < data.length) sub(s, data[i], path + '/' + i, spath + '/items/' + i); });
      if (schema.additionalItems !== undefined) {
        for (let i = schema.items.length; i < data.length; i++) sub(schema.additionalItems, data[i], path + '/' + i, spath + '/additionalItems');
      }
    } else if (schema.items !== undefined) {
      for (let i = start; i < data.length; i++) sub(schema.items, data[i], path + '/' + i, spath + '/items');
    }
    if (schema.contains !== undefined) {
      let n = 0;
      data.forEach((item, i) => { if (subErrors(schema.contains, item, path + '/' + i, spath + '/contains').length === 0) n++; });
      const min = typeof schema.minContains === 'number' ? schema.minContains : 1;
      if (n < min) err('contains', 'must contain at least ' + min + ' matching item(s) (found ' + n + ')');
      if (typeof schema.maxContains === 'number' && n > schema.maxContains) err('maxContains', 'must contain at most ' + schema.maxContains + ' matching item(s) (found ' + n + ')');
    }
  }

  // ---- objects
  if (data !== null && typeof data === 'object' && !Array.isArray(data)) {
    const keys = Object.keys(data);
    if (typeof schema.minProperties === 'number' && keys.length < schema.minProperties) err('minProperties', 'must have at least ' + schema.minProperties + ' properties (got ' + keys.length + ')');
    if (typeof schema.maxProperties === 'number' && keys.length > schema.maxProperties) err('maxProperties', 'must have at most ' + schema.maxProperties + ' properties (got ' + keys.length + ')');
    if (Array.isArray(schema.required)) {
      for (const k of schema.required) {
        if (!Object.prototype.hasOwnProperty.call(data, k)) errors.push({ path, schemaPath: spath + '/required', keyword: 'required', message: "missing required property '" + k + "'", params: { missing: k } });
      }
    }
    const props = schema.properties && typeof schema.properties === 'object' ? schema.properties : {};
    const patterns = schema.patternProperties && typeof schema.patternProperties === 'object' ? Object.keys(schema.patternProperties) : [];
    for (const k of keys) {
      const p = path + '/' + escapePointerToken(k);
      let matched = false;
      if (Object.prototype.hasOwnProperty.call(props, k)) { matched = true; sub(props[k], data[k], p, spath + '/properties/' + escapePointerToken(k)); }
      for (const pat of patterns) {
        if (getRegex(pat).test(k)) { matched = true; sub(schema.patternProperties[pat], data[k], p, spath + '/patternProperties/' + escapePointerToken(pat)); }
      }
      if (!matched && schema.additionalProperties !== undefined) {
        if (schema.additionalProperties === false) {
          errors.push({ path: p, schemaPath: spath + '/additionalProperties', keyword: 'additionalProperties', message: "unexpected property '" + k + "'", params: { property: k } });
        } else {
          sub(schema.additionalProperties, data[k], p, spath + '/additionalProperties');
        }
      }
      if (schema.propertyNames !== undefined) {
        const e = subErrors(schema.propertyNames, k, p, spath + '/propertyNames');
        if (e.length) err('propertyNames', "property name '" + k + "' is invalid: " + e[0].message);
      }
    }
    const depReq = { ...(schema.dependentRequired || {}) };
    if (schema.dependencies) for (const [k, v] of Object.entries(schema.dependencies)) {
      if (Array.isArray(v)) depReq[k] = v;
      else if (k in data) sub(v, data, path, spath + '/dependencies/' + escapePointerToken(k));
    }
    for (const [k, need] of Object.entries(depReq)) {
      if (k in data && Array.isArray(need)) for (const n of need) {
        if (!(n in data)) err('dependentRequired', "property '" + k + "' requires property '" + n + "'");
      }
    }
    if (schema.dependentSchemas) for (const [k, s] of Object.entries(schema.dependentSchemas)) {
      if (k in data) sub(s, data, path, spath + '/dependentSchemas/' + escapePointerToken(k));
    }
  }

  // ---- combinators
  if (Array.isArray(schema.allOf)) schema.allOf.forEach((s, i) => sub(s, data, path, spath + '/allOf/' + i));
  if (Array.isArray(schema.anyOf)) {
    const results = schema.anyOf.map((s, i) => subErrors(s, data, path, spath + '/anyOf/' + i));
    if (!results.some((r) => r.length === 0)) {
      const best = results.reduce((a, b) => (b.length < a.length ? b : a), results[0] || []);
      err('anyOf', 'must match at least one of ' + schema.anyOf.length + ' alternatives' + (best.length ? ' (closest: ' + (best[0].path || '/') + ' ' + best[0].message + ')' : ''));
    }
  }
  if (Array.isArray(schema.oneOf)) {
    const results = schema.oneOf.map((s, i) => subErrors(s, data, path, spath + '/oneOf/' + i));
    const ok = results.filter((r) => r.length === 0).length;
    if (ok === 0) {
      const best = results.reduce((a, b) => (b.length < a.length ? b : a), results[0] || []);
      err('oneOf', 'must match exactly one of ' + schema.oneOf.length + ' alternatives, matched none' + (best.length ? ' (closest: ' + (best[0].path || '/') + ' ' + best[0].message + ')' : ''));
    } else if (ok > 1) {
      err('oneOf', 'must match exactly one of ' + schema.oneOf.length + ' alternatives, matched ' + ok);
    }
  }
  if (schema.not !== undefined && subErrors(schema.not, data, path, spath + '/not').length === 0) err('not', 'must not match the schema in "not"');
  if (schema.if !== undefined) {
    const passes = subErrors(schema.if, data, path, spath + '/if').length === 0;
    if (passes && schema.then !== undefined) sub(schema.then, data, path, spath + '/then');
    if (!passes && schema.else !== undefined) sub(schema.else, data, path, spath + '/else');
  }
}

/**
 * Validate data against a schema.
 * @param {any} schema
 * @param {any} data
 * @param {{ schemas?: Record<string, any> | Map<string, any> | any[], maxDepth?: number }} [options]
 *   schemas: other schema documents for cross-file $ref (keyed by file name / $id; arrays use each $id).
 * @returns {ValidationResult}
 */
export function validate(schema, data, options = {}) {
  const ctx = {
    registry: buildRegistry(options.schemas, schema),
    warnings: new Set(),
    maxDepth: options.maxDepth ?? 64,
  };
  const errors = [];
  check(ctx, schema, data, '', '#', errors, schema, 0);
  return { valid: errors.length === 0, errors, warnings: [...ctx.warnings] };
}

/** "/path: message" one-liner for an error. */
export function formatError(e) {
  return (e.path === '' ? '(root)' : e.path) + ': ' + e.message;
}
