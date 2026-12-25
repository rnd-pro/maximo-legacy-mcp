#!/usr/bin/env node

import { parseArgs } from 'node:util';
import { runChecks } from '../src/maximo/check.js';
import { MaximoClient } from '../src/maximo/client.js';
import { readConfig } from '../src/maximo/config.js';
import { MaximoError } from '../src/maximo/error.js';
import { ScriptInstaller } from '../src/maximo/installer.js';
import { SCRIPT_KINDS, buildScript } from '../src/maximo/script-source.js';
import { startMcpServer } from '../src/mcp/server.js';

const USAGE = `Usage: maximo-legacy-mcp [--settings=<file>] [command]

  serve          Start the MCP server. The default command.
  install        Install or update the script that reads data. Needs an administrator login.
  install write  Install or update the script that changes data.
  script         Print the script that reads data, to install it by hand.
  script write   Print the script that changes data.
  check          Test the installed scripts and print a report. Only reads data.
  help           Show this text.

Settings are environment variables. --settings reads them from a file.
`;

/** @type {Record<string, { run: (argument: any) => void | Promise<void>, values?: string[] }>} */
const COMMANDS = {
  serve: {
    run: () => startMcpServer(process.env),
  },
  install: {
    run: installScript,
    values: SCRIPT_KINDS,
  },
  script: {
    run: printScript,
    values: SCRIPT_KINDS,
  },
  check: {
    run: printReport,
  },
  help: {
    run: () => {
      process.stdout.write(USAGE);
    },
  },
};

/**
 * @param {import('../src/maximo/script-source.js').ScriptKind} [kind]
 */
async function printScript(kind = 'read') {
  process.stdout.write(await buildScript(kind));
}

/** @type {Record<import('../src/maximo/script-source.js').ScriptKind, string>} */
const NEXT_STEPS = {
  read: 'Every Maximo user who can sign in can call it now. Limit the access as the installation guide describes.',
  write: 'It cannot change anything until you set WRITE_ACCESS at the top of the script in Maximo.',
};

/**
 * @param {import('../src/maximo/script-source.js').ScriptKind} [kind]
 */
async function installScript(kind = 'read') {
  let {
    name,
    result,
    newSettings,
  } = await new ScriptInstaller(readConfig(process.env)).install(kind);
  let messages = {
    installed: `Installed ${name}. ${NEXT_STEPS[kind]}`,
    updated: `Updated ${name}. Its settings were kept.`,
    unchanged: `${name} is already current.`,
  };
  console.log(messages[result]);
  if (newSettings.length) {
    console.log(`New settings with default values: ${newSettings.join(', ')}.`);
  }
}

async function printReport() {
  let config = readConfig(process.env);
  let counts = {
    ok: 0,
    skipped: 0,
    failed: 0,
  };
  for await (let check of runChecks(new MaximoClient(config), config.readScript.name)) {
    counts[check.result]++;
    console.log(`${check.result.toUpperCase().padEnd(9)}${check.name}: ${check.details}`);
  }
  console.log(`\n${counts.ok} ok, ${counts.skipped} skipped, ${counts.failed} failed`);
  if (counts.failed) {
    process.exitCode = 1;
  }
}

function parseCommandLine() {
  try {
    let {
      values,
      positionals,
    } = parseArgs({
      allowPositionals: true,
      options: {
        help: {
          type: 'boolean',
          short: 'h',
        },
        settings: {
          type: 'string',
        },
      },
    });
    let [
      name = 'serve',
      argument,
      ...extra
    ] = values.help ? [
      'help',
    ] : positionals;
    let command = Object.hasOwn(COMMANDS, name) ? COMMANDS[name] : null;
    let isValid = argument === undefined || command?.values?.includes(argument);
    if (command && isValid && !extra.length) {
      return {
        run: () => command.run(argument),
        settingsFile: values.settings,
      };
    }
  } catch {
    // Unknown options get the same answer as unknown commands.
  }
  throw new MaximoError('INVALID_COMMAND', USAGE);
}

/**
 * Variables that are already set win over the file.
 * @param {string} path
 */
function loadSettings(path) {
  try {
    process.loadEnvFile(path);
  } catch {
    throw new MaximoError('INVALID_CONFIG', `Cannot read the settings file ${path}.`);
  }
}

try {
  let {
    run,
    settingsFile,
  } = parseCommandLine();
  if (settingsFile) {
    loadSettings(settingsFile);
  }
  await run();
} catch (error) {
  console.error(error instanceof MaximoError ? error.message : error);
  process.exitCode = 1;
}
