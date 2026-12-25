import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { readConfig } from '../../src/maximo/config.js';
import { ScriptInstaller } from '../../src/maximo/installer.js';
import { buildScript } from '../../src/maximo/script-source.js';

const CURRENT = await buildScript('read');
const WRITE_SOURCE = await buildScript('write');

/** @typedef {{ method: string, url: string, override?: string | string[], body: any }} Call */

/**
 * Imitates the REST API for the AUTOSCRIPT object.
 * @param {import('node:test').TestContext} t
 * @param {{ source?: string, structure?: string, status?: number }} [options]
 */
async function connect(t, {
  source,
  structure = 'MXSCRIPT',
  status = 200,
} = {}) {
  /** @type {Call[]} */
  let calls = [];
  let server = createServer(async (request, response) => {
    let text = '';
    for await (let chunk of request) {
      text += chunk;
    }
    let url = new URL(request.url ?? '', 'http://maximo');
    calls.push({
      method: request.method ?? '',
      url: url.pathname,
      override: request.headers['x-method-override'],
      body: text ? JSON.parse(text) : null,
    });
    if (!url.pathname.startsWith(`/maximo/oslc/os/${structure}`)) {
      response.writeHead(400).end('{"Error":{"reasonCode":"BMXAA9301E","message":"Not found."}}');
      return;
    }
    if (request.method === 'GET') {
      assert.equal(url.searchParams.get('oslc.where'), 'autoscript="MCPREAD"');
      response.writeHead(status).end(JSON.stringify({
        member: source === undefined ? [] : [
          {
            href: 'http://internal.example.com:9080/maximo/oslc/os/mxscript/_TUNQUkVBRA--',
            autoscript: 'MCPREAD',
            source,
          },
        ],
      }));
      return;
    }
    response.writeHead(request.headers['x-method-override'] ? 204 : 201).end();
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  let address = /** @type {import('node:net').AddressInfo} */ (server.address());
  return {
    calls,
    installer: new ScriptInstaller(readConfig({
      MAXIMO_URL: `http://127.0.0.1:${address.port}/maximo`,
      MAXIMO_USER: 'admin',
      MAXIMO_PASSWORD: 'secret-password',
    })),
  };
}

/**
 * @param {string} from
 * @param {string} to
 */
function change(from, to) {
  let changed = CURRENT.replace(from, () => to);
  assert.notEqual(changed, CURRENT);
  return changed;
}

describe('script installer', () => {
  it('installs a new script', async (t) => {
    let {
      installer,
      calls,
    } = await connect(t);
    assert.equal((await installer.install('read')).result, 'installed');
    assert.equal(calls[1].url, '/maximo/oslc/os/MXSCRIPT');
    assert.equal(calls[1].override, undefined);
    assert.equal(calls[1].body.autoscript, 'MCPREAD');
    assert.equal(calls[1].body.scriptlanguage, 'javascript');
    assert.equal(calls[1].body.source, CURRENT);
  });

  it('uses the other object structure when the first one is missing', async (t) => {
    let {
      installer,
      calls,
    } = await connect(t, {
      structure: 'MXAPIAUTOSCRIPT',
    });
    await installer.install('read');
    assert.equal(calls.at(-1)?.url, '/maximo/oslc/os/MXAPIAUTOSCRIPT');
  });

  it('keeps the settings of the administrator in an update', async (t) => {
    let allowed = '[\n  \'WORKORDER\', // work\n  \'ASSET; $&\'\n]';
    let installed = change('ALLOWED_OBJECTS = []', `ALLOWED_OBJECTS = ${allowed}`)
      .replace('MAX_SIZE = 500', 'MAX_SIZE = 25')
      .replace('var MAX_LIST = 500;\n', '')
      .replace('function respond()', 'function oldRespond()')
      .replaceAll('\n', '\r\n');
    let {
      installer,
      calls,
    } = await connect(t, {
      source: installed,
    });
    let result = await installer.install('read');
    assert.equal(result.result, 'updated');
    assert.deepEqual(result.newSettings, [
      'MAX_LIST',
    ]);
    assert.equal(calls[1].url, '/maximo/oslc/os/MXSCRIPT/_TUNQUkVBRA--');
    assert.equal(calls[1].override, 'PATCH');
    assert.deepEqual(calls[1].body, {
      source: change('ALLOWED_OBJECTS = []', `ALLOWED_OBJECTS = ${allowed}`).replace('MAX_SIZE = 500', 'MAX_SIZE = 25'),
    });
  });

  let untouched = [
    {
      name: 'does nothing when the script is current',
      source: change('MAX_SIZE = 500', 'MAX_SIZE = 25'),
    },
    {
      name: 'does not overwrite a script of someone else',
      source: 'var responseBody = 1;',
      code: 'NAME_IN_USE',
    },
    {
      name: 'does not replace the write script with the read script',
      source: WRITE_SOURCE,
      code: 'NAME_IN_USE',
    },
    {
      name: 'does not guess settings that it cannot read',
      source: change('MAX_SIZE = 500', 'MAX_SIZE = (500'),
      code: 'INVALID_SETTINGS',
    },
    {
      name: 'reports missing permission',
      status: 403,
      code: 'ACCESS_DENIED',
    },
    {
      name: 'reports a Maximo without this API',
      structure: 'NONE',
      code: 'NOT_AVAILABLE',
    },
  ];
  for (let testCase of untouched) {
    it(testCase.name, async (t) => {
      let {
        installer,
        calls,
      } = await connect(t, testCase);
      if (testCase.code) {
        await assert.rejects(installer.install('read'), (/** @type {any} */ error) => {
          assert.equal(error.code, testCase.code);
          assert.ok(!error.message.includes('secret'));
          return true;
        });
      } else {
        assert.equal((await installer.install('read')).result, 'unchanged');
      }
      assert.ok(calls.every((call) => call.method === 'GET'), 'the script was changed');
    });
  }
});
