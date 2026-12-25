import { readFile } from 'node:fs/promises';

const SOURCE_DIR = new URL('../../autoscript/', import.meta.url);

const SHARED_PARTS = [
  'shared/common.js',
  'shared/dates.js',
  'shared/values.js',
  'shared/attributes.js',
  'shared/conditions.js',
  'shared/server.js',
];

const SCRIPTS = {
  read: {
    title: 'Reads Maximo data with a JSON query. Never changes data.',
    parts: [
      'read/settings.js',
      ...SHARED_PARTS,
      'read/access.js',
      'read/order.js',
      'read/schema.js',
      'read/query.js',
      'read/metadata.js',
      'read/actions.js',
      'shared/main.js',
    ],
  },
  write: {
    title: 'Creates, updates, and deletes Maximo records that the settings allow.',
    parts: [
      'write/settings.js',
      ...SHARED_PARTS,
      'write/access.js',
      'write/change.js',
      'write/actions.js',
      'shared/main.js',
    ],
  },
};

/** @typedef {keyof typeof SCRIPTS} ScriptKind */

export const SCRIPT_KINDS = /** @type {ScriptKind[]} */ (Object.keys(SCRIPTS));

/**
 * Tells which script of this package a source text is, if any.
 * @param {string} source
 * @returns {ScriptKind | undefined}
 */
export function findScriptKind(source) {
  return SCRIPT_KINDS.find((kind) => source.startsWith(describeScript(kind)));
}

/**
 * @param {ScriptKind} kind
 */
function describeScript(kind) {
  return `// maximo-legacy-mcp, ${kind} script. `;
}

/** The version that both scripts of this package report. */
export async function readScriptVersion() {
  let source = await readFile(new URL('shared/main.js', SOURCE_DIR), 'utf8');
  let version = /^var VERSION = '(.+)';$/m.exec(source);
  if (!version) {
    throw new Error('autoscript/shared/main.js has no VERSION.');
  }
  return version[1];
}

/**
 * Joins the script parts into the single source text that Maximo needs.
 * @param {ScriptKind} kind
 */
export async function buildScript(kind) {
  let {
    title,
    parts,
  } = SCRIPTS[kind];
  let sources = await Promise.all(parts.map((name) => readFile(new URL(name, SOURCE_DIR), 'utf8')));
  return `${describeScript(kind)}${title}

var responseBody = (function () {
'use strict';

${sources.join('\n')}
return respond();
}());
`;
}
