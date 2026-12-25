import { Script } from 'node:vm';
import { MaximoConnection } from './connection.js';
import { MaximoError } from './error.js';
import { buildScript, findScriptKind } from './script-source.js';

/** @typedef {import('./config.js').MaximoConfig} MaximoConfig */
/** @typedef {import('./script-source.js').ScriptKind} ScriptKind */

/**
 * @typedef {object} InstallResult
 * @property {string} name
 * @property {'installed' | 'updated' | 'unchanged'} result
 * @property {string[]} newSettings Settings that the installed script did not have.
 */

/** Object structures that Maximo versions use for automation scripts. */
const OBJECT_STRUCTURES = [
  'MXSCRIPT',
  'MXAPIAUTOSCRIPT',
];

/** The object structure does not exist, or nobody may use it. */
const UNAVAILABLE = [
  'BMXAA9301E',
  'BMXAA0024E',
];

const RECORD_ID = /^[A-Za-z0-9_-]+$/;
const SETTINGS = /^var ([A-Z_]+) = ([\s\S]*?);$/gm;

/** @type {Record<ScriptKind, string>} */
const DESCRIPTIONS = {
  read: 'MCP server: read data',
  write: 'MCP server: change data',
};

/** Installs and updates the scripts through the Maximo REST API. */
export class ScriptInstaller {
  /** @type {MaximoConfig} */
  #config;

  /** @type {MaximoConnection} */
  #connection;

  /**
   * @param {MaximoConfig} config
   */
  constructor(config) {
    this.#config = config;
    this.#connection = new MaximoConnection(config);
  }

  /**
   * @param {ScriptKind} kind
   * @returns {Promise<InstallResult>}
   */
  async install(kind) {
    let name = this.#findName(kind);
    let source = await buildScript(kind);
    let {
      url,
      record,
    } = await this.#findScript(name);
    if (!record) {
      await this.#save(url, {
        autoscript: name,
        description: DESCRIPTIONS[kind],
        status: 'Active',
        scriptlanguage: 'javascript',
        source,
      });
      return {
        name,
        result: 'installed',
        newSettings: [],
      };
    }
    let installed = readInstalledSource(record, name, kind);
    let updated = keepSettings(source, installed, name);
    if (updated.source !== installed) {
      await this.#save(`${url}/${readRecordId(record)}`, {
        source: updated.source,
      }, {
        'x-method-override': 'PATCH',
        patchtype: 'MERGE',
      });
    }
    return {
      name,
      result: updated.source === installed ? 'unchanged' : 'updated',
      newSettings: updated.newSettings,
    };
  }

  /**
   * @param {ScriptKind} kind
   */
  #findName(kind) {
    let names = {
      read: this.#config.readScript.name,
      write: this.#config.writeScript?.name ?? 'MCPWRITE',
    };
    return names[kind].toUpperCase();
  }

  /**
   * @param {string} name
   */
  async #findScript(name) {
    let query = new URLSearchParams({
      lean: '1',
      'oslc.select': 'autoscript,source',
      'oslc.where': `autoscript="${name}"`,
    });
    for (let structure of OBJECT_STRUCTURES) {
      let url = `${this.#config.apiUrl}/os/${structure}`;
      let answer = await this.#connection.send(`${url}?${query}`, {
        method: 'GET',
      });
      if (answer.ok && Array.isArray(answer.content?.member)) {
        return {
          url,
          record: answer.content.member[0],
        };
      }
      if (!UNAVAILABLE.includes(answer.content?.Error?.reasonCode)) {
        throw describeFailure(answer);
      }
    }
    throw new MaximoError('NOT_AVAILABLE', 'This Maximo does not offer automation scripts in its REST API. Install the script by hand.');
  }

  /**
   * @param {string} url
   * @param {Record<string, string>} values
   * @param {Record<string, string>} [headers]
   */
  async #save(url, values, headers) {
    let answer = await this.#connection.send(`${url}?lean=1`, {
      method: 'POST',
      headers,
      body: JSON.stringify(values),
    });
    if (!answer.ok) {
      throw describeFailure(answer);
    }
  }
}

/**
 * @param {{ status: number, content: any }} answer
 */
function describeFailure(answer) {
  if (answer.status === 403) {
    return new MaximoError('ACCESS_DENIED', 'This Maximo user may not manage automation scripts.');
  }
  let details = answer.content?.Error?.message;
  return new MaximoError('MAXIMO_ERROR', `Maximo returned status ${answer.status}${details ? `: ${details}` : '.'}`);
}

/**
 * Only the ID is used, because the address in the answer can point to another server.
 * @param {any} record
 */
function readRecordId(record) {
  let id = String(record.href).split('/').pop() ?? '';
  if (!RECORD_ID.test(id)) {
    throw new MaximoError('INVALID_RESPONSE', 'Maximo returned a script without a usable address.');
  }
  return id;
}

/**
 * @param {any} record
 * @param {string} name
 * @param {ScriptKind} kind
 */
function readInstalledSource(record, name, kind) {
  let source = String(record.source ?? '').replaceAll('\r\n', '\n');
  if (findScriptKind(source) !== kind) {
    throw new MaximoError('NAME_IN_USE', `Maximo already has another script with the name ${name}. It was not changed. Choose another name.`);
  }
  return source;
}

/**
 * @param {string} source
 */
function readSettings(source) {
  return new Map(Array.from(source.matchAll(SETTINGS), (match) => [
    match[1],
    match[2],
  ]));
}

/**
 * Copies the values that an administrator set in the installed script.
 * @param {string} source
 * @param {string} installed
 * @param {string} name
 */
function keepSettings(source, installed, name) {
  let [
    newBlock,
  ] = splitSettings(source, name);
  let [
    oldBlock,
  ] = splitSettings(installed, name);
  let values = readSettings(oldBlock);
  let names = Array.from(readSettings(newBlock).keys());
  let block = newBlock.replace(SETTINGS, (line, setting) => {
    let value = values.get(setting);
    if (value === undefined) {
      return line;
    }
    checkValue(value, setting, name);
    return `var ${setting} = ${value};`;
  });
  return {
    source: source.replace(newBlock, () => block),
    newSettings: names.filter((setting) => !values.has(setting)),
  };
}

/**
 * @param {string} source
 * @param {string} name
 */
function splitSettings(source, name) {
  let match = /^\/\/ Settings for administrators\.\n[\s\S]*?^\/\/ End of settings\.$/m.exec(source);
  if (!match) {
    throw unreadableSettings(name);
  }
  return match;
}

/**
 * Compiles the value without running it.
 * @param {string} value
 * @param {string} setting
 * @param {string} name
 */
function checkValue(value, setting, name) {
  try {
    new Script(`(${value}\n)`);
  } catch {
    throw unreadableSettings(`${name} (${setting})`);
  }
}

/**
 * @param {string} name
 */
function unreadableSettings(name) {
  return new MaximoError('INVALID_SETTINGS', `Cannot read the settings in ${name}. It was not changed. Update the script by hand.`);
}
