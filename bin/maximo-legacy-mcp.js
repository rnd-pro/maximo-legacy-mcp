#!/usr/bin/env node

import { runChecks } from '../src/maximo/check.js';
import { MaximoClient } from '../src/maximo/client.js';
import { readConfig } from '../src/maximo/config.js';
import { MaximoError } from '../src/maximo/error.js';
import { buildReadScript } from '../src/maximo/script-source.js';
import { startMcpServer } from '../src/mcp/server.js';

const USAGE = `Usage: maximo-legacy-mcp [command]

  serve   Start the MCP server. The default command.
  script  Print the script to install in Maximo.
  check   Test the installed script and print a report. Only reads data.
  help    Show this text.
`;

/** @type {Record<string, () => void | Promise<void>>} */
const COMMANDS = {
  serve: () => startMcpServer(process.env),
  script: async () => {
    process.stdout.write(await buildReadScript());
  },
  check: printReport,
  help: () => {
    process.stdout.write(USAGE);
  },
};

async function printReport() {
  let config = readConfig(process.env);
  let counts = {
    ok: 0,
    skipped: 0,
    failed: 0,
  };
  for await (let check of runChecks(new MaximoClient(config), config.scriptName)) {
    counts[check.result]++;
    console.log(`${check.result.toUpperCase().padEnd(9)}${check.name}: ${check.details}`);
  }
  console.log(`\n${counts.ok} ok, ${counts.skipped} skipped, ${counts.failed} failed`);
  if (counts.failed) {
    process.exitCode = 1;
  }
}

let [
  command = 'serve',
  ...extra
] = process.argv.slice(2);

try {
  if (extra.length || !Object.hasOwn(COMMANDS, command)) {
    throw new MaximoError('INVALID_COMMAND', USAGE);
  }
  await COMMANDS[command]();
} catch (error) {
  console.error(error instanceof MaximoError ? error.message : error);
  process.exitCode = 1;
}
