import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ENGINES, FakeMaximo } from '../engines/fake-maximo.js';
import { CONDITION_CASES } from './read-condition-cases.js';
import { REFUSAL_CASES } from './read-refusal-cases.js';
import { buildReadScript } from '../../src/maximo/script-source.js';

/** @typedef {import('../../types/read-script.js').ReadResult} ReadResult */

const SCRIPT = 'READ';
const RAW_SCRIPT = 'READRAW';

let source = await buildReadScript();
let rawSource = source.replace('ALLOW_RAW_WHERE = false', 'ALLOW_RAW_WHERE = true');
assert.notEqual(rawSource, source);

for (let engine of ENGINES) {
  describe(`read script in ${engine}`, () => {
    /** @type {FakeMaximo} */
    let maximo;

    before(async () => {
      maximo = await FakeMaximo.start(engine);
      await maximo.installScript(SCRIPT, source);
      await maximo.installScript(RAW_SCRIPT, rawSource);
    });

    after(() => maximo?.stop());

    beforeEach(() => maximo.reset());

    /**
     * @param {Record<string, unknown>} schema
     * @param {{ from?: number, size?: number }} [page]
     * @returns {Promise<ReadResult>}
     */
    async function readItems(schema, page) {
      let response = await maximo.callScript(SCRIPT, {
        type: 'item',
        schema,
        ...page,
      });
      assert.equal(response.error, undefined);
      return response;
    }

    /** Every opened set is closed, and nothing is changed. */
    async function assertCleanJournal() {
      let entries = await maximo.journal();
      let count = (/** @type {string} */ event) => entries.filter((entry) => entry.event === event).length;
      assert.equal(count('close'), count('open'), 'sets stay open');
      assert.equal(count('set') + count('save'), 0, 'data was changed');
    }

    it('reads every field type', async () => {
      let response = await readItems({
        $WHERE: {
          itemnum: 'ITEM-1',
        },
        itemid: 'Long',
        description: 'String',
        statusdate: 'Date',
        expires: 'Date',
        opens: 'Date',
        rotating: 'Boolean',
        price: 'Double',
        description_longdescription: 'String',
      });
      assert.deepEqual(response.data, [
        {
          itemid: 1,
          description: 'Pump 1',
          statusdate: '1970-01-02T00:00:00.000Z',
          expires: '2027-01-15',
          opens: '08:30:00',
          rotating: true,
          price: 12.5,
          description_longdescription: 'Long text',
        },
      ]);
      assert.equal(response.version, '1.0.0');
      await assertCleanJournal();
    });

    it('returns null for empty values', async () => {
      let response = await readItems({
        $WHERE: {
          itemnum: 'ITEM-2',
        },
        expires: 'Date',
        price: 'Double',
        description_longdescription: 'String',
      });
      assert.deepEqual(response.data, [
        {
          expires: null,
          price: null,
          description_longdescription: null,
        },
      ]);
    });

    it('reads nested relationships with conditions', async () => {
      let response = await readItems({
        $WHERE: {
          itemid: {
            '<=': 3,
          },
        },
        itemnum: 'String',
        itemspec: {
          $WHERE: {
            assetattrid: 'COLOR',
          },
          alnvalue: 'String',
        },
      });
      assert.deepEqual(response.data, [
        {
          itemnum: 'ITEM-1',
          itemspec: [
            {
              alnvalue: 'Красный',
            },
          ],
        },
        {
          itemnum: 'ITEM-2',
          itemspec: [
            {
              alnvalue: `O'Neil blue`,
            },
          ],
        },
        {
          itemnum: 'ITEM-3',
          itemspec: [],
        },
      ]);
      assert.deepEqual(response.truncated, []);
      await assertCleanJournal();
    });

    it('limits a query without size and reports the total count', async () => {
      let response = await readItems({
        itemnum: 'String',
      });
      assert.equal(response.data.length, 50);
      assert.equal(response.count, 1000);
      assert.equal((await maximo.journal('fetch')).length, 50);
    });

    it('reads the requested page', async () => {
      let response = await readItems({
        itemnum: 'String',
      }, {
        from: 998,
        size: 10,
      });
      assert.deepEqual(response.data.map((record) => record.itemnum), [
        'ITEM-999',
        'ITEM-1000',
      ]);
    });

    it('sorts by several attributes', async () => {
      let response = await readItems({
        $WHERE: {
          itemid: {
            '<=': 4,
          },
        },
        $ORDER: {
          status: 'asc',
          statusdate: 'desc',
        },
        itemid: 'Long',
      });
      assert.deepEqual(response.data.map((record) => record.itemid), [
        4,
        2,
        3,
        1,
      ]);
    });

    it('keeps pages stable when sorted values are equal', async () => {
      await readItems({
        $ORDER: {
          status: 'asc',
        },
        itemid: 'Long',
        samestatus: {
          itemid: 'Long',
        },
      }, {
        size: 1,
      });
      await readItems({
        itemid: 'Long',
      }, {
        size: 1,
      });
      let orders = await maximo.journal('order');
      assert.deepEqual(orders.map((entry) => entry.detail), [
        'STATUS asc, ITEMID asc',
        'ITEMID asc',
      ]);
    });

    it('sorts relationships', async () => {
      let response = await readItems({
        $WHERE: {
          itemnum: 'ITEM-1',
        },
        itemspec: {
          $ORDER: {
            assetattrid: 'desc',
          },
          assetattrid: 'String',
        },
      });
      assert.deepEqual(response.data[0].itemspec, [
        {
          assetattrid: 'SIZE',
        },
        {
          assetattrid: 'COLOR',
        },
      ]);
    });

    it('describes an object', async () => {
      let response = await maximo.callScript(SCRIPT, {
        action: 'describe',
        type: 'workorder',
      });
      assert.equal(response.object, 'WORKORDER');
      assert.equal(response.description, 'Work orders');
      assert.deepEqual(response.attributes.find((/** @type {{ name: string }} */ attribute) => attribute.name === 'REPORTDATE'), {
        name: 'REPORTDATE',
        title: 'Reported Date',
        type: 'Date',
        maxType: 'DATETIME',
        searchable: true,
      });
      assert.deepEqual(response.relationships, [
        {
          name: 'ASSET',
          object: 'ASSET',
        },
      ]);
      await assertCleanJournal();
    });

    it('describes only readable attributes, with types that a query accepts', async () => {
      let description = await maximo.callScript(SCRIPT, {
        action: 'describe',
        type: 'item',
      });
      /** @type {{ name: string, type: string, searchable: boolean }[]} */
      let attributes = description.attributes;
      assert.ok(!attributes.some((attribute) => attribute.name === 'SECRET'));
      assert.deepEqual(attributes.filter((attribute) => !attribute.searchable).map((attribute) => attribute.name), [
        'OPENS',
        'DESCRIPTION_LONGDESCRIPTION',
      ]);
      let schema = Object.fromEntries(attributes.map((attribute) => [
        attribute.name,
        attribute.type,
      ]));
      let response = await readItems(schema, {
        size: 2,
      });
      assert.equal(response.data.length, 2);
    });

    it('reports its status', async () => {
      let response = await maximo.callScript(SCRIPT, {
        action: 'status',
      });
      assert.equal(response.engine.toLowerCase(), engine);
      assert.equal(response.user, 'MAXREADER');
      assert.equal(response.timeZone, 'America/New_York');
      assert.equal(response.canWrite, false);
      assert.equal(response.allowRawWhere, false);
      assert.deepEqual(response.maximoVersion, [
        'Fake Maximo 7.6.1.2',
      ]);
    });

    it('returns only the count for size 0', async () => {
      let response = await readItems({
        $WHERE: {
          status: 'ACTIVE',
        },
      }, {
        size: 0,
      });
      assert.deepEqual(response.data, []);
      assert.equal(response.count, 500);
      assert.equal((await maximo.journal('fetch')).length, 0);
    });

    it('reports relationships that were cut', async () => {
      let response = await readItems({
        samestatus: {
          itemnum: 'String',
        },
      }, {
        size: 2,
      });
      assert.deepEqual(response.data.map((record) => /** @type {unknown[]} */ (record.samestatus).length), [
        100,
        100,
      ]);
      assert.deepEqual(response.truncated, [
        'samestatus',
      ]);
    });

    it('stops when the whole response is too large', async () => {
      let response = await maximo.callScript(SCRIPT, {
        type: 'item',
        schema: {
          samestatus: {
            itemnum: 'String',
          },
        },
        size: 500,
      });
      assert.equal(response.error.code, 'LIMIT_EXCEEDED');
      await assertCleanJournal();
    });

    it('keeps quotes and parameter marks inside text values', async () => {
      let attack = `x' or '1'='1 :2`;
      let response = await readItems({
        $WHERE: {
          description: attack,
          status: 'ACTIVE',
        },
        itemnum: 'String',
      });
      assert.equal(response.count, 0);
      let conditions = await maximo.journal('where');
      assert.deepEqual(conditions.map((entry) => entry.detail), [
        `DESCRIPTION = 'x'' or ''1''=''1 :2' and STATUS = 'ACTIVE'`,
      ]);
    });

    it('accepts SQL text only when an administrator allows it', async () => {
      let response = await maximo.callScript(RAW_SCRIPT, {
        type: 'item',
        schema: {
          $WHERE: `itemnum = 'ITEM-1'`,
          itemnum: 'String',
        },
      });
      assert.equal(response.count, 1);
    });

    it('refuses invalid JSON', async () => {
      let response = await fetch(`${maximo.url}/maximo/oslc/script/${SCRIPT}`, {
        method: 'POST',
        body: '{',
      });
      let content = /** @type {import('../../types/read-script.js').ScriptFailure} */ (await response.json());
      assert.equal(content.error.code, 'INVALID_QUERY');
    });

    it('names all unknown attributes at once', async () => {
      let response = await maximo.callScript(SCRIPT, {
        type: 'item',
        schema: {
          first: 'String',
          itemnum: 'String',
          second: 'Date',
        },
      });
      assert.equal(response.error.message, 'ITEM has no attribute "first", "second".');
    });

    it('returns Maximo error messages', async () => {
      let response = await maximo.callScript(SCRIPT, {
        type: 'item',
        schema: {
          missing: {
            itemnum: 'String',
          },
        },
      });
      assert.deepEqual(response.error, {
        code: 'MAXIMO_ERROR',
        message: 'system#unknownrelationship',
      });
      await assertCleanJournal();
    });

    describe('finds records by', () => {
      for (let testCase of CONDITION_CASES) {
        it(testCase.name, async () => {
          let response = await readItems({
            $WHERE: testCase.conditions,
          }, {
            size: 0,
          });
          assert.equal(response.count, testCase.count);
        });
      }
    });

    describe('refuses', () => {
      for (let testCase of REFUSAL_CASES) {
        it(testCase.name, async () => {
          let response = await maximo.callScript(SCRIPT, testCase.query);
          assert.equal(response.error?.code, testCase.code, JSON.stringify(response));
          assert.equal((await maximo.journal('fetch')).length, 0, 'data was read');
          await assertCleanJournal();
        });
      }
    });
  });
}
