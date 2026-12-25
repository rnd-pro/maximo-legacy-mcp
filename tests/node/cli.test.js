import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ENGINES, FakeMaximo } from '../engines/fake-maximo.js';

const COMMAND = fileURLToPath(new URL('../../bin/maximo-legacy-mcp.js', import.meta.url));
const PASSWORD = 'secret-password';

/**
 * @param {string} command Words separated by spaces.
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {Promise<{ code: number, stdout: string, stderr: string }>}
 */
function run(command, env = {}) {
  return new Promise((resolve) => {
    let child = execFile(process.execPath, [
      COMMAND,
      ...command.split(' '),
    ], {
      env,
    }, (_, stdout, stderr) => resolve({
      code: child.exitCode ?? -1,
      stdout,
      stderr,
    }));
  });
}

let {
  stdout: source,
} = await run('script');
let {
  stdout: writeSource,
} = await run('script write');

for (let engine of ENGINES) {
  describe(`check command in ${engine}`, () => {
    /** @type {FakeMaximo} */
    let maximo;

    before(async () => {
      maximo = await FakeMaximo.start(engine);
    });

    after(() => maximo?.stop());

    beforeEach(() => maximo.reset());

    /**
     * @param {string} script
     * @param {NodeJS.ProcessEnv} [env]
     */
    async function check(script, env = {}) {
      await maximo.installScript('MCPREAD', script);
      let result = await run('check', {
        MAXIMO_URL: `${maximo.url}/maximo`,
        MAXIMO_USER: 'reader',
        MAXIMO_PASSWORD: PASSWORD,
        ...env,
      });
      assert.equal(result.stderr, '');
      assert.ok(!result.stdout.includes(PASSWORD), 'the report contains the password');
      return result;
    }

    it('accepts the printed script and changes nothing', async () => {
      let result = await check(source);
      assert.match(result.stdout, /\n\d+ ok, 0 skipped, 0 failed\n$/);
      assert.equal(result.code, 0);
      assert.equal((await maximo.journal('set')).length, 0);
      assert.equal((await maximo.journal('save')).length, 0);
    });

    it('signs in with an API key, as MAS needs', async () => {
      await maximo.installScript('MCPREAD', source);
      let result = await run('check', {
        MAXIMO_URL: maximo.url,
        MAXIMO_API_KEY: PASSWORD,
      });
      assert.equal(result.code, 0, result.stdout);
      assert.ok(!result.stdout.includes(PASSWORD));
    });

    it('checks the write script without changing data', async () => {
      let env = {
        MAXIMO_WRITE_SCRIPT: 'MCPWRITE',
      };
      await maximo.installScript('MCPWRITE', writeSource.replace('WRITE_ACCESS = {}', 'WRITE_ACCESS = {ITEM: [\'update\']}'));
      assert.match((await check(source, env)).stdout, /^OK +Write script: .+ITEM \(update\)$/m);
      assert.equal((await maximo.journal('save')).length, 0);
      await maximo.installScript('MCPWRITE', writeSource.replace('WRITE_ACCESS = {}', 'WRITE_ACCESS = {ITEM: \'update\'}'));
      assert.match((await check(source, env)).stdout, /^FAILED +Write script: Correct WRITE_ACCESS for ITEM/m);
    });

    it('stops after one call when another script answers', async () => {
      let result = await check(`
        Packages.psdi.server.MXServer.getMXServer().getMboSet('ITEM', request.getUserInfo()).close();
        var responseBody = '{"data":[]}';
      `);
      assert.match(result.stdout, /^FAILED +Connection: .+\n\n0 ok, 0 skipped, 1 failed\n$/);
      assert.equal(result.code, 1);
      assert.equal((await maximo.journal('open')).length, 1);
    });

    let defects = [
      {
        name: 'an outdated script',
        from: 'var VERSION = \'',
        to: 'var VERSION = \'0.',
        check: 'Read script',
      },
      {
        name: 'a wrong time conversion',
        from: 'Date(date.getTime())',
        to: 'Date(date.getTime() + 3600000)',
        check: 'Dates, numbers, flags',
      },
      {
        name: 'a misspelled allowed object',
        from: 'ALLOWED_OBJECTS = []',
        to: 'ALLOWED_OBJECTS = [\'item\', \'ITEMX\']',
        check: 'Allowed objects',
      },
    ];
    for (let defect of defects) {
      it(`reports ${defect.name}`, async () => {
        let broken = source.replace(defect.from, defect.to);
        assert.notEqual(broken, source);
        let result = await check(broken);
        assert.deepEqual(Array.from(result.stdout.matchAll(/^FAILED +(.+?):/gm), (match) => match[1]), [
          defect.check,
        ]);
        assert.equal(result.code, 1);
      });
    }
  });
}

describe('command line', () => {
  let helpCommands = [
    'help',
    '--help',
    '-h',
    'check --help',
  ];
  for (let command of helpCommands) {
    it(`shows the usage for "${command}" without an error`, async () => {
      let result = await run(command);
      assert.equal(result.code, 0);
      assert.match(result.stdout, /^Usage: /);
      assert.equal(result.stderr, '');
    });
  }

  it('refuses unknown commands', async () => {
    let result = await run('constructor');
    assert.equal(result.code, 1);
    assert.match(result.stderr, /^Usage: /);
  });
});
