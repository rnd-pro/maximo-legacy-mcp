import { MaximoError } from './error.js';
import { readScriptVersion } from './script-source.js';

/** @typedef {import('./client.js').MaximoClient} MaximoClient */
/** @typedef {import('../../types/read-script.js').AttributeDescription} AttributeDescription */
/** @typedef {import('../../types/read-script.js').Comparison} Comparison */
/** @typedef {import('../../types/read-script.js').ReadRecord} ReadRecord */
/** @typedef {import('../../types/read-script.js').ReadSchema} ReadSchema */
/** @typedef {import('../../types/read-script.js').ScriptStatus} ScriptStatus */

/**
 * @typedef {object} Outcome
 * @property {'ok' | 'skipped' | 'failed'} result
 * @property {string} details
 */

/** @typedef {Outcome & { name: string }} CheckResult */

const PAGE_SIZE = 2;
const WRITE_ACTIONS = [
  'create',
  'update',
  'delete',
];

/**
 * Only system objects that every Maximo has, so that the report contains no business data.
 * @type {Record<string, { object: string, run: (client: MaximoClient, scriptName: string) => Promise<Outcome> }>}
 */
const CHECKS = {
  Metadata: {
    object: 'MAXOBJECT',
    run: checkMetadata,
  },
  Conditions: {
    object: 'MAXOBJECT',
    run: checkConditions,
  },
  'Sorting and pages': {
    object: 'MAXOBJECT',
    run: checkPages,
  },
  Relationships: {
    object: 'MAXOBJECT',
    run: checkRelationships,
  },
  'Dates, numbers, flags': {
    object: 'AUTOSCRIPT',
    run: checkValues,
  },
};

/**
 * @param {string} details
 * @returns {Outcome}
 */
function ok(details) {
  return {
    result: 'ok',
    details,
  };
}

/**
 * @param {string} details
 * @returns {Outcome}
 */
function skipped(details) {
  return {
    result: 'skipped',
    details,
  };
}

/**
 * @param {boolean} valid
 * @param {string} message
 */
function expect(valid, message) {
  if (!valid) {
    throw new MaximoError('CHECK_FAILED', message);
  }
}

/**
 * @param {ScriptStatus} status
 */
function describeConnection(status) {
  return ok(`${status.maximoVersion.join(', ')}; ${status.engine}, Java ${status.javaVersion}; time zone ${status.timeZone}`);
}

/**
 * @param {string} version
 */
async function expectCurrentVersion(version) {
  let expected = await readScriptVersion();
  expect(version === expected, `Maximo has version ${version}, and this package has ${expected}. Install the current script.`);
}

/**
 * Asks only for the status, because every other action of this script changes data.
 * @param {MaximoClient} client
 */
async function checkWriteScript(client) {
  let status = await client.writeStatus();
  await expectCurrentVersion(status.version);
  let access = Object.entries(status.writeAccess);
  let wrong = access.filter(([, actions]) => !Array.isArray(actions) || actions.some((action) => !WRITE_ACTIONS.includes(action)));
  expect(!wrong.length, `Correct WRITE_ACCESS for ${wrong.map(([name]) => name).join(', ')}. Use lists of ${WRITE_ACTIONS.join(', ')}.`);
  let summary = access.map(([name, actions]) => `${name} (${actions.join(', ')})`).join(', ');
  return ok(`version ${status.version}; up to ${status.maxChanges} records per request; allowed changes: ${summary || 'none, because WRITE_ACCESS is empty'}`);
}

/**
 * @param {ScriptStatus} status
 */
async function checkReadScript(status) {
  await expectCurrentVersion(status.version);
  return ok(`version ${status.version}; up to ${status.maxSize} records per query; SQL text in "$WHERE" is ${status.allowRawWhere ? 'allowed' : 'refused'}`);
}

/**
 * Finds misspelled names. Reads only the description of each object.
 * @param {MaximoClient} client
 * @param {string[]} names
 */
async function checkAllowedObjects(client, names) {
  let failed = [];
  for (let name of names) {
    try {
      await client.describe(name);
    } catch (error) {
      if (!(error instanceof MaximoError)) {
        throw error;
      }
      failed.push(`${name} (${error.message})`);
    }
  }
  expect(!failed.length, `Cannot read ${failed.join(', ')}. Correct ALLOWED_OBJECTS in the script.`);
  return ok(names.join(', '));
}

/**
 * @param {MaximoClient} client
 */
async function checkMetadata(client) {
  let description = await client.describe('MAXOBJECT');
  let hasName = description.attributes.some((attribute) => attribute.name === 'OBJECTNAME' && attribute.searchable);
  expect(hasName, 'MAXOBJECT is described without its attribute OBJECTNAME.');
  return ok(`${description.attributes.length} attributes and ${description.relationships.length} relationships of MAXOBJECT`);
}

/**
 * @param {MaximoClient} client
 */
async function checkConditions(client) {
  let result = await client.query({
    type: 'MAXOBJECT',
    schema: {
      $WHERE: {
        objectname: 'MAXOBJECT',
      },
      objectname: 'String',
    },
  });
  expect(result.count === 1 && result.data[0]?.objectname === 'MAXOBJECT', `A search for one object returned ${result.count} records.`);
  return ok('one record found by its name');
}

/**
 * @param {MaximoClient} client
 */
async function checkPages(client) {
  /**
   * @param {'asc' | 'desc'} direction
   * @param {number} from
   * @param {number} size
   */
  async function readNames(direction, from, size) {
    let result = await client.query({
      type: 'MAXOBJECT',
      schema: {
        $ORDER: {
          objectname: direction,
        },
        objectname: 'String',
      },
      from,
      size,
    });
    return result.data.map((record) => record.objectname);
  }

  let names = await readNames('asc', 0, PAGE_SIZE * 2);
  let pages = [
    ...await readNames('asc', 0, PAGE_SIZE),
    ...await readNames('asc', PAGE_SIZE, PAGE_SIZE),
  ];
  expect(new Set(names).size === PAGE_SIZE * 2, 'The first records are missing or repeated.');
  expect(names.join() === pages.join(), 'Two pages do not match the same records read at once.');
  let last = await readNames('desc', 0, 1);
  expect(last.length === 1 && !names.includes(last[0]), 'Descending order starts with the same records as ascending.');
  return ok('pages do not overlap, and both directions work');
}

/**
 * @param {MaximoClient} client
 */
async function checkRelationships(client) {
  let description = await client.describe('MAXOBJECT');
  let relationship = description.relationships.find((item) => item.object === 'MAXATTRIBUTE');
  if (!relationship) {
    return skipped('MAXOBJECT has no relationship to MAXATTRIBUTE');
  }
  let result = await client.query({
    type: 'MAXOBJECT',
    schema: {
      $WHERE: {
        objectname: 'MAXOBJECT',
      },
      [relationship.name]: {
        objectname: 'String',
      },
    },
  });
  let related = /** @type {ReadRecord[]} */ (result.data[0]?.[relationship.name] ?? []);
  if (!related.length) {
    return skipped(`${relationship.name} returned no records`);
  }
  expect(related.every((record) => record.objectname === 'MAXOBJECT'), `${relationship.name} returned records of other objects.`);
  return ok(`${related.length} related records read`);
}

/**
 * A database can keep fractions of a second that a condition cannot express, so times match within a second.
 * @param {AttributeDescription} attribute
 * @param {string | number | boolean} value
 * @returns {Comparison}
 */
function matchValue(attribute, value) {
  if (attribute.maxType !== 'DATETIME') {
    return {
      '=': value,
    };
  }
  let second = Math.floor(Date.parse(String(value)) / 1000) * 1000;
  return {
    '>=': new Date(second).toISOString(),
    '<=': new Date(second + 1000).toISOString(),
  };
}

/**
 * Finds the record of the script itself by the values that were read from it.
 * @param {MaximoClient} client
 * @param {string} scriptName
 */
async function checkValues(client, scriptName) {
  let description = await client.describe('AUTOSCRIPT');
  let attributes = description.attributes.filter((attribute) => attribute.searchable && attribute.type !== 'String');
  let autoscript = scriptName.toUpperCase();
  let result = await client.query({
    type: 'AUTOSCRIPT',
    schema: {
      $WHERE: {
        autoscript,
      },
      ...Object.fromEntries(attributes.map((attribute) => [
        attribute.name,
        attribute.type,
      ])),
    },
  });
  let record = result.data[0];
  if (!record) {
    return skipped(`this user cannot read the record of ${autoscript}`);
  }
  let filled = attributes.filter((attribute) => record[attribute.name] !== null);
  let failed = [];
  for (let attribute of filled) {
    let value = /** @type {string | number | boolean} */ (record[attribute.name]);
    let found = await client.query({
      type: 'AUTOSCRIPT',
      schema: {
        $WHERE: {
          autoscript,
          [attribute.name]: matchValue(attribute, value),
        },
      },
      size: 0,
    });
    if (found.count !== 1) {
      failed.push(attribute.name);
    }
  }
  expect(!failed.length, `The record of ${autoscript} is not found by its own values: ${failed.join(', ')}.`);
  return ok(`${filled.length} values read and found again`);
}

/**
 * @param {string} name
 * @param {() => Outcome | Promise<Outcome>} check
 * @returns {Promise<CheckResult>}
 */
async function runCheck(name, check) {
  try {
    return {
      name,
      ...await check(),
    };
  } catch (error) {
    if (!(error instanceof MaximoError)) {
      throw error;
    }
    return {
      name,
      result: 'failed',
      details: error.message,
    };
  }
}

/**
 * Stops if the calls do not reach the current read script. Another script could react to queries in its own way.
 * @param {MaximoClient} client
 * @param {string} scriptName Name of the read script.
 */
export async function* runChecks(client, scriptName) {
  /** @type {ScriptStatus | undefined} */
  let status;
  yield await runCheck('Connection', async () => {
    status = await client.status();
    return describeConnection(status);
  });
  if (!status) {
    return;
  }
  let current = status;
  let version = await runCheck('Read script', () => checkReadScript(current));
  yield version;
  if (version.result === 'failed') {
    return;
  }
  let allowed = current.allowedObjects.map((name) => name.toUpperCase());
  if (allowed.length) {
    yield await runCheck('Allowed objects', () => checkAllowedObjects(client, allowed));
  }
  for (let [name, check] of Object.entries(CHECKS)) {
    yield await runCheck(name, () => {
      if (allowed.length && !allowed.includes(check.object)) {
        return skipped(`${check.object} is not in ALLOWED_OBJECTS`);
      }
      return check.run(client, scriptName);
    });
  }
  if (client.canWrite) {
    yield await runCheck('Write script', () => checkWriteScript(client));
  }
}
