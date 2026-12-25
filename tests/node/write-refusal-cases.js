const UPDATE = {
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

/** @type {{ name: string, query: unknown, code: string }[]} */
export const REFUSAL_CASES = [
  {
    name: 'a request without an action',
    query: {
      type: 'item',
      schema: {
        itemnum: 'String',
      },
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'an update without conditions',
    query: {
      ...UPDATE,
      where: undefined,
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'an update with empty conditions',
    query: {
      ...UPDATE,
      where: {},
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'SQL text as conditions',
    query: {
      ...UPDATE,
      where: '1=1',
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'an update without the expected number',
    query: {
      ...UPDATE,
      expectedCount: undefined,
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'an expected number of zero',
    query: {
      ...UPDATE,
      expectedCount: 0,
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'more records than one request can change',
    query: {
      ...UPDATE,
      where: {
        status: 'ACTIVE',
      },
      expectedCount: 500,
    },
    code: 'LIMIT_EXCEEDED',
  },
  {
    name: 'fewer expected records than the conditions match',
    query: {
      ...UPDATE,
      where: {
        status: 'ACTIVE',
      },
      expectedCount: 1,
    },
    code: 'COUNT_MISMATCH',
  },
  {
    name: 'more expected records than the conditions match',
    query: {
      ...UPDATE,
      expectedCount: 2,
    },
    code: 'COUNT_MISMATCH',
  },
  {
    name: 'an update without values',
    query: {
      ...UPDATE,
      values: {},
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'a delete without conditions',
    query: {
      action: 'delete',
      type: 'item',
      expectedCount: 1,
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'a delete with another number of records',
    query: {
      action: 'delete',
      type: 'item',
      where: {
        status: 'ACTIVE',
      },
      expectedCount: 1,
    },
    code: 'COUNT_MISMATCH',
  },
  {
    name: 'an object that is not in the settings',
    query: {
      ...UPDATE,
      type: 'asset',
      where: {
        assetnum: 'P-101',
      },
    },
    code: 'NOT_ALLOWED',
  },
  {
    name: 'an action that the settings do not allow',
    query: {
      action: 'delete',
      type: 'workorder',
      where: {
        wonum: '1001',
      },
      expectedCount: 1,
    },
    code: 'NOT_ALLOWED',
  },
  {
    name: 'related records that the settings do not allow',
    query: {
      ...UPDATE,
      values: {
        description: 'Changed',
        imglib: [
          {
            imagename: 'new.png',
          },
        ],
      },
    },
    code: 'NOT_ALLOWED',
  },
  {
    name: 'an encrypted attribute',
    query: {
      ...UPDATE,
      values: {
        secret: 'text',
      },
    },
    code: 'NOT_ALLOWED',
  },
  {
    name: 'an unknown attribute after a valid one',
    query: {
      ...UPDATE,
      values: {
        description: 'Changed',
        missing: 'text',
      },
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'an attribute of a related object',
    query: {
      ...UPDATE,
      values: {
        'samestatus.description': 'Changed',
      },
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'an object as a value',
    query: {
      ...UPDATE,
      values: {
        description: {
          text: 'Changed',
        },
      },
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'a number for text',
    query: {
      ...UPDATE,
      values: {
        description: 5,
      },
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'an integer that loses digits',
    query: {
      ...UPDATE,
      values: {
        itemid: 1e17,
      },
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'a date that does not exist',
    query: {
      ...UPDATE,
      values: {
        expires: '2026-02-30',
      },
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'an unknown property',
    query: {
      ...UPDATE,
      accessModifier: 2,
    },
    code: 'INVALID_QUERY',
  },
];
