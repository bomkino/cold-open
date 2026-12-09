import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const typeMatches = {
  array: Array.isArray,
  boolean: (value) => typeof value === 'boolean',
  integer: Number.isSafeInteger,
  null: (value) => value === null,
  number: Number.isFinite,
  object: (value) => value !== null && typeof value === 'object' && !Array.isArray(value),
  string: (value) => typeof value === 'string',
};

/** Implements the vocabulary used in library/schema. No remote references. */
export function validateJson(schema, value, path = '$', root = schema) {
  if (schema === true) return [];
  if (schema === false) return [`${path} is not allowed.`];
  if (schema.$ref) {
    if (!schema.$ref.startsWith('#/$defs/')) throw new Error(`Unsupported reference ${schema.$ref}`);
    const name = schema.$ref.slice('#/$defs/'.length);
    if (!root.$defs?.[name]) throw new Error(`Missing schema definition ${name}`);
    return validateJson(root.$defs[name], value, path, root);
  }
  if (schema.oneOf) {
    const alternatives = schema.oneOf.map((candidate) => validateJson(candidate, value, path, root));
    const matches = alternatives.filter((errors) => !errors.length).length;
    if (matches === 1) return [];
    if (matches > 1) return [`${path} matches more than one layer kind.`];
    const closest = alternatives.sort((a, b) => a.length - b.length)[0];
    return [`${path} does not match its layer kind.`, ...closest];
  }
  const errors = [];
  const add = (message) => errors.push(`${path} ${message}`);
  if (schema.type && ![schema.type].flat().some((type) => typeMatches[type](value))) {
    add(`must be ${[schema.type].flat().join(' or ')}.`);
    return errors;
  }
  if (Object.hasOwn(schema, 'const') && schema.const !== value) add(`must be ${JSON.stringify(schema.const)}.`);
  if (schema.enum && !schema.enum.includes(value)) add(`must be one of ${schema.enum.join(', ')}.`);
  if (typeof value === 'number') {
    if (schema.minimum !== undefined && value < schema.minimum) add(`must be at least ${schema.minimum}.`);
    if (schema.maximum !== undefined && value > schema.maximum) add(`must be at most ${schema.maximum}.`);
  }
  if (typeof value === 'string') {
    if (schema.minLength !== undefined && [...value].length < schema.minLength) add('must contain text.');
    if (schema.pattern && !new RegExp(schema.pattern, 'u').test(value)) add(`must match ${schema.pattern}.`);
  }
  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) add(`needs ${schema.minItems} items.`);
    if (schema.maxItems !== undefined && value.length > schema.maxItems) add(`allows at most ${schema.maxItems} items.`);
    if (schema.uniqueItems && new Set(value.map((item) => JSON.stringify(item))).size !== value.length) add('contains duplicate items.');
    for (const [index, item] of value.entries()) {
      const spec = schema.prefixItems?.[index] ?? schema.items;
      if (spec !== undefined) errors.push(...validateJson(spec, item, `${path}[${index}]`, root));
    }
  }
  if (typeMatches.object(value)) {
    for (const property of schema.required ?? []) {
      if (!Object.hasOwn(value, property)) add(`is missing ${property}.`);
    }
    for (const [property, item] of Object.entries(value)) {
      const spec = Object.hasOwn(schema.properties ?? {}, property) ? schema.properties[property] : schema.additionalProperties;
      if (spec !== undefined) errors.push(...validateJson(spec, item, `${path}.${property}`, root));
    }
  }
  return errors;
}

export const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'));

export async function jsonFiles(directory) {
  try {
    return (await readdir(directory, { recursive: true })).sort()
      .filter((name) => name.endsWith('.json')).map((name) => join(directory, name));
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

export const collections = {
  layout: ['library/layouts', 'library/examples/layout.json'],
  palette: ['library/palettes'],
  fontpair: ['library/fontpairs'],
  scale: ['library/scales'],
  'deck-recipe': ['library/recipes', 'library/examples/deck-recipe.json'],
  'sample-copy': ['library/samples', 'library/examples/sample-copy.json'],
};

export async function validateCollections() {
  const results = [];
  for (const [name, locations] of Object.entries(collections)) {
    const schema = await readJson(`library/schema/${name}.schema.json`);
    for (const location of locations) {
      const files = location.endsWith('.json') ? [location] : await jsonFiles(location);
      for (const file of files) results.push({ file, issues: validateJson(schema, await readJson(file)) });
    }
  }
  return results;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const results = await validateCollections();
  for (const { file, issues } of results) for (const issue of issues) console.error(`${file}: ${issue}`);
  process.exitCode = results.some(({ issues }) => issues.length) ? 1 : 0;
  console.log(`Validated ${results.length} library files.`);
}
