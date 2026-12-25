import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { FakeMaximo } from '../engines/fake-maximo.js';
import { buildScript } from '../../src/maximo/script-source.js';

const PASSWORD = 'secret-password';

describe('MCP server', () => {
  /** @type {FakeMaximo} */
  let maximo;
  /** @type {Client} */
  let client;
  /** @type {Client} */
  let writeClient;

  /**
   * @param {Record<string, string>} [env]
   */
  async function connect(env = {}) {
    let connected = new Client({
      name: 'test',
      version: '1.0.0',
    });
    await connected.connect(new StdioClientTransport({
      command: process.execPath,
      args: [
        fileURLToPath(new URL('../../bin/maximo-legacy-mcp.js', import.meta.url)),
      ],
      env: {
        MAXIMO_URL: `${maximo.url}/maximo`,
        MAXIMO_USER: 'reader',
        MAXIMO_PASSWORD: PASSWORD,
        ...env,
      },
    }));
    return connected;
  }

  before(async () => {
    maximo = await FakeMaximo.start('nashorn');
    await maximo.installScript('MCPREAD', await buildScript('read'));
    await maximo.installScript('MCPWRITE', (await buildScript('write')).replace('WRITE_ACCESS = {}', 'WRITE_ACCESS = {WORKORDER: ["update"]}'));
    client = await connect();
    writeClient = await connect({
      MAXIMO_WRITE_SCRIPT: 'MCPWRITE',
    });
  });

  after(async () => {
    await client?.close();
    await writeClient?.close();
    await maximo?.stop();
  });

  /**
   * @param {string} name
   * @param {Record<string, unknown>} [input]
   * @param {Client} [connected]
   */
  async function callTool(name, input = {}, connected = client) {
    let result = await connected.callTool({
      name,
      arguments: input,
    });
    let content = /** @type {{ text: string }[]} */ (result.content);
    assert.ok(!content[0].text.includes(PASSWORD), 'the result contains the password');
    return {
      isError: result.isError === true,
      data: JSON.parse(content[0].text),
    };
  }

  it('offers only tools marked as read-only', async () => {
    let list = await client.listTools();
    assert.ok(list.tools.length > 0);
    assert.ok(list.tools.every((tool) => tool.annotations?.readOnlyHint));
  });

  it('offers tools that change data only with a write script', async () => {
    let list = await writeClient.listTools();
    let deleting = list.tools.find((tool) => tool.name === 'maximo_delete');
    assert.equal(deleting?.annotations?.readOnlyHint, false);
    assert.equal(deleting?.annotations?.destructiveHint, true);
    let status = await callTool('maximo_status', {}, writeClient);
    assert.equal(status.data.canWrite, true);
    assert.deepEqual(status.data.writeAccess, {
      WORKORDER: [
        'update',
      ],
    });
  });

  it('updates a record only when the expected number matches', async () => {
    let request = {
      type: 'workorder',
      where: {
        wonum: '1007',
        wopriority: 5,
      },
      values: {
        wopriority: 4,
      },
      expectedCount: 1,
    };
    let first = await callTool('maximo_update', request, writeClient);
    assert.equal(first.isError, false);
    assert.equal(first.data.records[0].WONUM, '1007');
    let second = await callTool('maximo_update', request, writeClient);
    assert.equal(second.isError, true);
    assert.equal(second.data.error.code, 'COUNT_MISMATCH');
    await maximo.reset();
  });

  it('reports the connection status', async () => {
    let result = await callTool('maximo_status');
    assert.equal(result.isError, false);
    assert.equal(result.data.url, `${maximo.url}/maximo`);
    assert.equal(result.data.canWrite, false);
  });

  it('finds attributes and relationships by text', async () => {
    let result = await callTool('maximo_describe', {
      type: 'workorder',
      search: 'asset',
    });
    assert.deepEqual(result.data.attributes.map((/** @type {{ name: string }} */ attribute) => attribute.name), [
      'ASSETNUM',
    ]);
    assert.equal(result.data.relationships.length, 1);
  });

  it('reads sorted records with relationships', async () => {
    let result = await callTool('maximo_query', {
      type: 'workorder',
      schema: {
        $WHERE: {
          status: 'APPR',
        },
        $ORDER: {
          reportdate: 'desc',
        },
        wonum: 'String',
        asset: {
          description: 'String',
        },
      },
      size: 1,
    });
    assert.equal(result.data.count, 3);
    assert.deepEqual(result.data.data, [
      {
        wonum: '1006',
        asset: [
          {
            description: 'Air compressor',
          },
        ],
      },
    ]);
  });

  it('returns script errors as tool errors', async () => {
    let result = await callTool('maximo_query', {
      type: 'workorder',
      schema: {
        $DELETE: true,
      },
    });
    assert.equal(result.isError, true);
    assert.equal(result.data.error.code, 'NOT_ALLOWED');
    assert.equal((await maximo.journal('save')).length, 0);
  });
});
