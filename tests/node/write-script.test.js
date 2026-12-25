import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ENGINES, FakeMaximo } from '../engines/fake-maximo.js';
import { REFUSAL_CASES } from './write-refusal-cases.js';
import { buildScript } from '../../src/maximo/script-source.js';

const SCRIPT = 'WRITE';
const CLOSED_SCRIPT = 'CLOSED';
const READ_SCRIPT = 'READ';
const ACCESS = `{item: ['create', 'update', 'delete'], ITEMSPEC: ['create'], WORKORDER: ['create', 'update'], WORKLOG: ['create'], ASSET: 'update'}`;

let source = await buildScript('write');
let openSource = source.replace('WRITE_ACCESS = {}', `WRITE_ACCESS = ${ACCESS}`);
assert.notEqual(openSource, source);

for (let engine of ENGINES) {
  describe(`write script in ${engine}`, () => {
    /** @type {FakeMaximo} */
    let maximo;

    before(async () => {
      maximo = await FakeMaximo.start(engine);
      await maximo.installScript(SCRIPT, openSource);
      await maximo.installScript(CLOSED_SCRIPT, source);
      await maximo.installScript(READ_SCRIPT, await buildScript('read'));
    });

    after(() => maximo?.stop());

    beforeEach(() => maximo.reset());

    /**
     * @param {Record<string, unknown>} request
     */
    async function change(request) {
      let response = await maximo.callScript(SCRIPT, request);
      assert.equal(response.error, undefined);
      return response;
    }

    /**
     * @param {string} type
     * @param {Record<string, unknown>} schema
     */
    async function read(type, schema) {
      let response = await maximo.callScript(READ_SCRIPT, {
        type,
        schema,
      });
      assert.equal(response.error, undefined);
      return response.data;
    }

    async function assertSetsClosed() {
      let entries = await maximo.journal();
      let count = (/** @type {string} */ event) => entries.filter((entry) => entry.event === event).length;
      assert.equal(count('close'), count('open'), 'sets stay open');
    }

    it('creates a record with related records in one save', async () => {
      let response = await change({
        action: 'create',
        type: 'workorder',
        values: {
          description: 'Check pump',
          assetnum: 'P-101',
          wopriority: 2,
          worklog: [
            {
              description: 'First',
            },
            {
              description: 'Second',
            },
          ],
        },
      });
      assert.deepEqual(response.records, [
        {
          WORKORDERID: 8,
          WONUM: '1008',
        },
      ]);
      assert.equal(response.changeCount, 3);
      assert.deepEqual((await maximo.journal('save')).map((entry) => entry.detail), [
        'inserted=3 updated=0 deleted=0',
      ]);
      await assertSetsClosed();
      assert.deepEqual(await read('workorder', {
        $WHERE: {
          wonum: '1008',
        },
        wopriority: 'Long',
        asset: {
          description: 'String',
        },
        worklog: {
          description: 'String',
        },
      }), [
        {
          wopriority: 2,
          asset: [
            {
              description: 'Cooling water pump',
            },
          ],
          worklog: [
            {
              description: 'First',
            },
            {
              description: 'Second',
            },
          ],
        },
      ]);
    });

    it('writes every attribute type with the same Java method in both engines', async () => {
      let values = {
        description: 'O\'Neil "насос"',
        itemid: 5000,
        price: 7,
        rotating: false,
        expires: '2027-03-14',
        opens: '06:45:00',
        statusdate: '2026-07-01T12:30:15+02:00',
        description_longdescription: 'Long text',
      };
      await change({
        action: 'update',
        type: 'item',
        where: {
          itemnum: 'ITEM-1',
        },
        values,
        expectedCount: 1,
      });
      assert.deepEqual((await maximo.journal('set')).map((entry) => entry.detail), [
        'DESCRIPTION String',
        'ITEMID long',
        'PRICE double',
        'ROTATING boolean',
        'EXPIRES Date',
        'OPENS Date',
        'STATUSDATE Date',
        'DESCRIPTION_LONGDESCRIPTION String',
      ]);
      assert.deepEqual(await read('item', {
        $WHERE: {
          itemnum: 'ITEM-1',
        },
        description: 'String',
        itemid: 'Long',
        price: 'Double',
        rotating: 'Boolean',
        expires: 'Date',
        opens: 'Date',
        statusdate: 'Date',
        description_longdescription: 'String',
      }), [
        {
          ...values,
          statusdate: '2026-07-01T10:30:15.000Z',
        },
      ]);
    });

    it('clears a value with null', async () => {
      await change({
        action: 'update',
        type: 'item',
        where: {
          itemnum: 'ITEM-1',
        },
        values: {
          price: null,
        },
        expectedCount: 1,
      });
      assert.deepEqual(await read('item', {
        $WHERE: {
          itemnum: 'ITEM-1',
        },
        price: 'Double',
      }), [
        {
          price: null,
        },
      ]);
    });

    it('changes only the matching records', async () => {
      let response = await change({
        action: 'update',
        type: 'workorder',
        where: {
          assetnum: 'F-310',
        },
        values: {
          wopriority: 2,
        },
        expectedCount: 2,
      });
      assert.deepEqual(response.records.map((/** @type {{ WONUM: string }} */ record) => record.WONUM), [
        '1004',
        '1005',
      ]);
      let changed = await read('workorder', {
        $WHERE: {
          wopriority: 2,
        },
        wonum: 'String',
      });
      assert.deepEqual(changed.map((/** @type {{ wonum: string }} */ record) => record.wonum), [
        '1001',
        '1004',
        '1005',
      ]);
      assert.equal((await maximo.journal('save')).length, 1);
    });

    it('deletes only the matching record', async () => {
      await change({
        action: 'delete',
        type: 'item',
        where: {
          itemnum: 'ITEM-2',
        },
        expectedCount: 1,
      });
      assert.deepEqual((await maximo.journal('save')).map((entry) => entry.detail), [
        'inserted=0 updated=0 deleted=1',
      ]);
      await assertSetsClosed();
    });

    it('saves nothing when a related record is not valid', async () => {
      let response = await maximo.callScript(SCRIPT, {
        action: 'create',
        type: 'workorder',
        values: {
          description: 'Check pump',
          worklog: [
            {
              description: 'Valid',
            },
            {
              logtype: 'CLIENTNOTE',
            },
          ],
        },
      });
      assert.equal(response.error.code, 'MAXIMO_ERROR');
      assert.equal((await maximo.journal('save')).length, 0);
      assert.equal((await read('workorder', {
        wonum: 'String',
      })).length, 7);
      await assertSetsClosed();
    });

    it('counts related records in the limit', async () => {
      let response = await maximo.callScript(SCRIPT, {
        action: 'create',
        type: 'workorder',
        values: {
          worklog: new Array(20).fill({
            description: 'Note',
          }),
        },
      });
      assert.equal(response.error.code, 'LIMIT_EXCEEDED');
      assert.equal((await maximo.journal('save')).length, 0);
    });

    it('changes nothing until an administrator allows it', async () => {
      let request = {
        action: 'update',
        type: 'item',
        where: {
          itemnum: 'ITEM-1',
        },
        values: {
          description: 'Changed',
        },
        expectedCount: 1,
      };
      assert.equal((await maximo.callScript(CLOSED_SCRIPT, request)).error.code, 'NOT_ALLOWED');
      assert.equal((await maximo.journal('open')).length, 0);
    });

    describe('refuses', () => {
      for (let testCase of REFUSAL_CASES) {
        it(testCase.name, async () => {
          let response = await maximo.callScript(SCRIPT, testCase.query);
          assert.equal(response.error?.code, testCase.code, JSON.stringify(response));
          assert.equal((await maximo.journal('save')).length, 0, 'data was saved');
          await assertSetsClosed();
        });
      }
    });
  });
}
