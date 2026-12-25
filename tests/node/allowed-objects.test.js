import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ENGINES, FakeMaximo } from '../engines/fake-maximo.js';
import { buildReadScript } from '../../src/maximo/script-source.js';

let source = await buildReadScript();

/**
 * @param {string} name
 * @param {string} value
 */
function withSetting(name, value) {
  let changed = source.replace(new RegExp(`^var ${name} = .*;$`, 'm'), `var ${name} = ${value};`);
  assert.notEqual(changed, source);
  return changed;
}

for (let engine of ENGINES) {
  describe(`allowed objects in ${engine}`, () => {
    /** @type {FakeMaximo} */
    let maximo;

    before(async () => {
      maximo = await FakeMaximo.start(engine);
      await maximo.installScript('LIMITED', withSetting('ALLOWED_OBJECTS', '["item", "ITEMSPEC"]'));
      await maximo.installScript('MISTAKE', withSetting('ALLOWED_OBJECTS', '"ITEMSPEC"'));
      await maximo.installScript('FLAT', withSetting('MAX_DEPTH', '0'));
    });

    after(() => maximo?.stop());

    beforeEach(() => maximo.reset());

    it('reads listed objects and their relationships', async () => {
      let response = await maximo.callScript('LIMITED', {
        type: 'Item',
        schema: {
          itemnum: 'String',
          itemspec: {
            assetattrid: 'String',
          },
          samestatus: {
            itemnum: 'String',
          },
        },
        size: 1,
      });
      assert.equal(response.error, undefined);
      assert.equal(response.data[0].itemspec.length, 2);
    });

    it('describes only relationships to listed objects', async () => {
      let response = await maximo.callScript('LIMITED', {
        action: 'describe',
        type: 'item',
      });
      assert.deepEqual(response.relationships.map((/** @type {{ object: string }} */ relationship) => relationship.object), [
        'ITEMSPEC',
        'ITEM',
      ]);
    });

    let refusals = [
      {
        name: 'another object',
        object: 'WORKORDER',
        query: {
          type: 'workorder',
          schema: {
            wonum: 'String',
          },
        },
      },
      {
        name: 'the count of another object',
        object: 'WORKORDER',
        query: {
          type: 'workorder',
          schema: {},
          size: 0,
        },
      },
      {
        name: 'the description of another object',
        object: 'WORKORDER',
        query: {
          action: 'describe',
          type: 'workorder',
        },
      },
      {
        name: 'a relationship to another object',
        object: 'IMGLIB',
        query: {
          type: 'item',
          schema: {
            imglib: {
              imagename: 'String',
            },
          },
        },
      },
      {
        name: 'a nested relationship to another object',
        object: 'IMGLIB',
        query: {
          type: 'item',
          schema: {
            samestatus: {
              imglib: {
                imagename: 'String',
              },
            },
          },
        },
      },
    ];
    for (let refusal of refusals) {
      it(`refuses ${refusal.name}`, async () => {
        let response = await maximo.callScript('LIMITED', refusal.query);
        assert.deepEqual(response.error, {
          code: 'NOT_ALLOWED',
          message: `Object "${refusal.object}" cannot be read. Allowed objects: item, ITEMSPEC.`,
        });
        assert.equal(response.data, undefined);
        let journal = await maximo.journal();
        assert.ok(!journal.some((entry) => entry.event === 'fetch' && entry.object === refusal.object), 'data was read');
        assert.equal(journal.filter((entry) => entry.event === 'open').length, journal.filter((entry) => entry.event === 'close').length);
      });
    }

    it('refuses everything when the setting is not a list', async () => {
      for (let type of [
        'item',
        'itemspec',
      ]) {
        let response = await maximo.callScript('MISTAKE', {
          type,
          schema: {
            itemnum: 'String',
          },
        });
        assert.equal(response.error.code, 'SCRIPT_ERROR');
      }
    });

    it('turns relationships off with depth 0', async () => {
      let main = await maximo.callScript('FLAT', {
        type: 'item',
        schema: {
          itemnum: 'String',
        },
        size: 1,
      });
      assert.equal(main.data.length, 1);
      await maximo.reset();
      let related = await maximo.callScript('FLAT', {
        type: 'item',
        schema: {
          samestatus: {
            itemnum: 'String',
          },
        },
      });
      assert.equal(related.error.code, 'LIMIT_EXCEEDED');
      assert.equal((await maximo.journal('open')).length, 0);
    });
  });
}
