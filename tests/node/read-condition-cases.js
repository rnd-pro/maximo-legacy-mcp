/** @type {{ name: string, conditions: import('../../types/read-script.js').Conditions, count: number }[]} */
export const CONDITION_CASES = [
  {
    name: 'equal text',
    conditions: {
      itemnum: 'ITEM-7',
    },
    count: 1,
  },
  {
    name: 'text in the case of the attribute',
    conditions: {
      itemnum: 'item-7',
    },
    count: 1,
  },
  {
    name: 'equal number',
    conditions: {
      itemid: 7,
    },
    count: 1,
  },
  {
    name: 'decimal number',
    conditions: {
      price: {
        '>': 12.4,
      },
    },
    count: 1,
  },
  {
    name: 'flag',
    conditions: {
      rotating: true,
    },
    count: 1,
  },
  {
    name: 'several attributes',
    conditions: {
      status: 'ACTIVE',
      itemid: {
        '<=': 10,
      },
    },
    count: 5,
  },
  {
    name: 'range',
    conditions: {
      itemid: {
        '>': 10,
        '<': 14,
      },
    },
    count: 3,
  },
  {
    name: 'limits included',
    conditions: {
      itemid: {
        '>=': 10,
        '<=': 14,
      },
    },
    count: 5,
  },
  {
    name: 'not equal',
    conditions: {
      status: {
        '!=': 'ACTIVE',
      },
    },
    count: 500,
  },
  {
    name: 'like',
    conditions: {
      description: {
        like: 'Pump 99%',
      },
    },
    count: 11,
  },
  {
    name: 'list of text',
    conditions: {
      itemnum: {
        in: [
          'ITEM-1',
          'ITEM-2',
          'NONE',
        ],
      },
    },
    count: 2,
  },
  {
    name: 'list of numbers',
    conditions: {
      itemid: {
        in: [
          1,
          2,
          3,
        ],
      },
    },
    count: 3,
  },
  {
    name: 'empty value',
    conditions: {
      price: null,
    },
    count: 999,
  },
  {
    name: 'filled value',
    conditions: {
      price: {
        '!=': null,
      },
    },
    count: 1,
  },
  {
    name: 'date',
    conditions: {
      expires: '2027-01-15',
    },
    count: 1,
  },
  {
    name: 'date range',
    conditions: {
      expires: {
        '>': '2027-01-15',
      },
    },
    count: 0,
  },
  {
    name: 'timestamp',
    conditions: {
      statusdate: {
        '<=': '1970-01-03T00:00:00Z',
      },
    },
    count: 2,
  },
  {
    name: 'timestamp with an offset',
    conditions: {
      statusdate: {
        '<=': '1970-01-02T19:00:00-05:00',
      },
    },
    count: 2,
  },
  {
    name: 'timestamp by server day',
    conditions: {
      statusdate: {
        '<': '1970-01-03',
      },
    },
    count: 2,
  },
  {
    name: 'no conditions',
    conditions: {},
    count: 1000,
  },
  {
    name: 'timestamp with a fraction',
    conditions: {
      statusdate: {
        '<': '1970-01-02T00:00:01.5Z',
      },
    },
    count: 1,
  },
];
