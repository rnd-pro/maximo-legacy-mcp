import { readFile } from 'node:fs/promises';

const SOURCE_DIR = new URL('../../autoscript/', import.meta.url);

const READ_PARTS = [
  'settings.js',
  'common.js',
  'dates.js',
  'conditions.js',
  'order.js',
  'schema.js',
  'read.js',
  'metadata.js',
  'main.js',
];

/** The version that the script of this package reports. */
export async function readScriptVersion() {
  let source = await readFile(new URL('main.js', SOURCE_DIR), 'utf8');
  let version = /^var VERSION = '(.+)';$/m.exec(source);
  if (!version) {
    throw new Error('autoscript/main.js has no VERSION.');
  }
  return version[1];
}

/** Joins the script parts into the single source text that Maximo needs. */
export async function buildReadScript() {
  let parts = await Promise.all(READ_PARTS.map((name) => readFile(new URL(name, SOURCE_DIR), 'utf8')));
  return `// Reads Maximo data with a JSON query. Never changes data.

var responseBody = (function () {
'use strict';

${parts.join('\n')}
return respond();
}());
`;
}
