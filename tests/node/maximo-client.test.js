import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { MaximoClient } from '../../src/maximo/client.js';
import { readConfig } from '../../src/maximo/config.js';

const LOGIN = {
  MAXIMO_USER: 'reader',
  MAXIMO_PASSWORD: 'secret-password',
};
const ENCODED_LOGIN = Buffer.from('reader:secret-password').toString('base64');
const STATUS = JSON.stringify({
  version: '1.0.0',
  user: 'READER',
});

/** @typedef {import('node:http').IncomingMessage} IncomingMessage */
/** @typedef {import('node:http').ServerResponse} ServerResponse */

/**
 * Starts a server in place of Maximo, and a client connected to it.
 * @param {import('node:test').TestContext} t
 * @param {(request: IncomingMessage, response: ServerResponse) => void} handler
 * @param {NodeJS.ProcessEnv} [env]
 */
async function connect(t, handler, env = LOGIN) {
  /** @type {IncomingMessage[]} */
  let requests = [];
  let server = createServer((request, response) => {
    requests.push(request);
    handler(request, response);
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  let address = /** @type {import('node:net').AddressInfo} */ (server.address());
  let client = new MaximoClient(readConfig({
    MAXIMO_URL: `http://127.0.0.1:${address.port}/maximo`,
    ...env,
  }));
  return {
    client,
    requests,
  };
}

/**
 * @param {string} code
 */
function failure(code) {
  return (/** @type {any} */ error) => {
    assert.equal(error.code, code);
    assert.ok(!error.message.includes('secret'), 'the message contains a secret');
    return true;
  };
}

describe('Maximo client', () => {
  let logins = [
    {
      method: 'maxauth',
      env: LOGIN,
      header: 'maxauth',
      value: ENCODED_LOGIN,
      path: '/maximo/oslc/script/MCPREAD?lean=1',
    },
    {
      method: 'basic',
      env: {
        ...LOGIN,
        MAXIMO_AUTH: 'basic',
      },
      header: 'authorization',
      value: `Basic ${ENCODED_LOGIN}`,
      path: '/maximo/oslc/script/MCPREAD?lean=1',
    },
    {
      method: 'apikey',
      env: {
        MAXIMO_API_KEY: 'secret-key',
      },
      header: 'apikey',
      value: 'secret-key',
      path: '/maximo/api/script/MCPREAD?lean=1',
    },
  ];
  for (let login of logins) {
    it(`signs in with ${login.method}`, async (t) => {
      let {
        client,
        requests,
      } = await connect(t, (_, response) => response.end(STATUS), login.env);
      assert.equal((await client.status()).user, 'READER');
      assert.equal(requests[0].url, login.path);
      assert.equal(requests[0].headers[login.header], login.value);
    });
  }

  it('reuses the Maximo session', async (t) => {
    let {
      client,
      requests,
    } = await connect(t, (_, response) => {
      response.setHeader('Set-Cookie', [
        'JSESSIONID=abc=1; Path=/; HttpOnly',
        'LtpaToken2=xyz; Path=/',
      ]);
      response.end(STATUS);
    });
    await client.status();
    await client.status();
    assert.equal(requests[0].headers.cookie, undefined);
    assert.equal(requests[1].headers.cookie, 'JSESSIONID=abc=1; LtpaToken2=xyz');
  });

  it('does not follow a redirect to a login page', async (t) => {
    let {
      client,
      requests,
    } = await connect(t, (_, response) => {
      response.writeHead(302, {
        Location: '/maximo/webclient/login/login.jsp',
      }).end();
    });
    await assert.rejects(client.status(), failure('LOGIN_FAILED'));
    assert.equal(requests.length, 1);
  });

  let failures = [
    {
      name: 'a login page',
      status: 200,
      type: 'text/html;charset=UTF-8',
      body: '<html></html>',
      code: 'LOGIN_FAILED',
    },
    {
      name: 'a refused login',
      status: 401,
      type: 'text/plain',
      body: '',
      code: 'LOGIN_FAILED',
    },
    {
      name: 'missing permission',
      status: 403,
      type: 'text/plain',
      body: '',
      code: 'ACCESS_DENIED',
    },
    {
      name: 'a missing script',
      status: 404,
      type: 'text/plain',
      body: '',
      code: 'SCRIPT_NOT_FOUND',
    },
    {
      name: 'a server error',
      status: 500,
      type: 'application/json',
      body: '{"Error":{"message":"BMXAA0000E"}}',
      code: 'MAXIMO_ERROR',
    },
    {
      name: 'an answer from another script',
      status: 200,
      type: 'application/json',
      body: '{"data":[]}',
      code: 'INVALID_RESPONSE',
    },
    {
      name: 'an error from the script',
      status: 200,
      type: 'application/json',
      body: '{"version":"1.0.0","error":{"code":"NOT_ALLOWED","message":"No."}}',
      code: 'NOT_ALLOWED',
    },
  ];
  for (let testCase of failures) {
    it(`reports ${testCase.name}`, async (t) => {
      let {
        client,
      } = await connect(t, (_, response) => {
        response.writeHead(testCase.status, {
          'Content-Type': testCase.type,
        }).end(testCase.body);
      });
      await assert.rejects(client.status(), failure(testCase.code));
    });
  }

  it('stops waiting after the timeout', async (t) => {
    let {
      client,
    } = await connect(t, () => {}, {
      ...LOGIN,
      MAXIMO_TIMEOUT: '0.1',
    });
    await assert.rejects(client.status(), failure('TIMEOUT'));
  });

  it('reports connection problems without secrets', async () => {
    let config = readConfig({
      ...LOGIN,
      MAXIMO_URL: 'http://127.0.0.1:1/maximo',
    });
    await assert.rejects(new MaximoClient(config).status(), failure('CONNECTION_FAILED'));
    config.authHeaders = {
      apikey: 'secret\nkey',
    };
    await assert.rejects(new MaximoClient(config).status(), failure('CONNECTION_FAILED'));
  });

  describe('changes', () => {
    const REQUEST = {
      type: 'item',
      where: {
        itemnum: 'ITEM-1',
      },
      expectedCount: 1,
    };
    const WRITE_ENV = {
      ...LOGIN,
      MAXIMO_WRITE_SCRIPT: 'MCPWRITE',
      MAXIMO_TIMEOUT: '0.3',
    };

    /** @type {{ name: string, code: string, handler: (request: IncomingMessage, response: ServerResponse) => void }[]} */
    let outcomes = [
      {
        name: 'no answer',
        code: 'RESULT_UNKNOWN',
        handler: () => {},
      },
      {
        name: 'a connection cut after sending',
        code: 'RESULT_UNKNOWN',
        handler: (request) => request.socket.destroy(),
      },
      {
        name: 'a gateway timeout',
        code: 'RESULT_UNKNOWN',
        handler: (_, response) => response.writeHead(504).end(),
      },
      {
        name: 'an unreadable answer',
        code: 'RESULT_UNKNOWN',
        handler: (_, response) => response.end('{"records":'),
      },
      {
        name: 'a refusal by the script',
        code: 'COUNT_MISMATCH',
        handler: (_, response) => response.end('{"version":"1.0.0","error":{"code":"COUNT_MISMATCH","message":"No."}}'),
      },
      {
        name: 'a missing script',
        code: 'SCRIPT_NOT_FOUND',
        handler: (_, response) => response.writeHead(404).end(),
      },
    ];
    for (let outcome of outcomes) {
      it(`reports ${outcome.name} as ${outcome.code}, without a second request`, async (t) => {
        let {
          client,
          requests,
        } = await connect(t, outcome.handler, WRITE_ENV);
        await assert.rejects(client.delete(REQUEST), failure(outcome.code));
        assert.deepEqual(requests.map((request) => request.url), [
          '/maximo/oslc/script/MCPWRITE?lean=1',
        ]);
      });
    }

    it('knows that nothing was sent to a closed port', async (t) => {
      let server = createServer().listen(0, '127.0.0.1');
      await once(server, 'listening');
      let address = /** @type {import('node:net').AddressInfo} */ (server.address());
      server.close();
      await once(server, 'close');
      let client = new MaximoClient(readConfig({
        MAXIMO_URL: `http://127.0.0.1:${address.port}/maximo`,
        ...WRITE_ENV,
      }));
      await assert.rejects(client.delete(REQUEST), failure('CONNECTION_FAILED'));
    });

    it('are refused without a write script', async (t) => {
      let {
        client,
        requests,
      } = await connect(t, (_, response) => response.end(STATUS));
      await assert.rejects(client.delete(REQUEST), failure('NOT_ALLOWED'));
      assert.equal(requests.length, 0);
    });
  });

  it('refuses unsafe settings without showing them', () => {
    let settings = [
      {
        MAXIMO_URL: 'https://reader:secret@maximo.example.com/maximo',
        ...LOGIN,
      },
      {
        MAXIMO_URL: 'https://maximo.example.com/maximo',
        MAXIMO_API_KEY: 'secret\nkey',
      },
      {
        MAXIMO_URL: 'https://maximo.example.com/maximo',
        MAXIMO_AUTH: 'constructor',
        ...LOGIN,
      },
      {
        MAXIMO_URL: 'https://maximo.example.com/maximo',
        MAXIMO_READ_SCRIPT: '../secret',
        ...LOGIN,
      },
    ];
    for (let env of settings) {
      assert.throws(() => readConfig(env), failure('INVALID_CONFIG'));
    }
  });
});
