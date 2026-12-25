/** @type {{ name: string, query: unknown, code: import('../../types/read-script.js').ReadErrorCode }[]} */
export const REFUSAL_CASES = [
  {
    name: 'a query that is not an object',
    query: 'item',
    code: 'INVALID_QUERY',
  },
  {
    name: 'a query without a schema',
    query: {
      type: 'item',
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'unknown query properties',
    query: {
      type: 'item',
      schema: {
        itemnum: 'String',
      },
      where: '1=1',
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'an empty selection',
    query: {
      type: 'item',
      schema: {},
    },
    code: 'INVALID_QUERY',
  },
  {
    name: '$ADD',
    query: {
      type: 'item',
      schema: {
        $ADD: {
          itemnum: 'NEW',
        },
        itemnum: 'String',
      },
    },
    code: 'NOT_ALLOWED',
  },
  {
    name: '$MODIFY',
    query: {
      type: 'item',
      schema: {
        $MODIFY: {
          status: 'NEW',
        },
        itemnum: 'String',
      },
    },
    code: 'NOT_ALLOWED',
  },
  {
    name: '$DELETE',
    query: {
      type: 'item',
      schema: {
        $DELETE: true,
      },
    },
    code: 'NOT_ALLOWED',
  },
  {
    name: 'nested write commands',
    query: {
      type: 'item',
      schema: {
        itemspec: {
          $DELETE: true,
        },
      },
    },
    code: 'NOT_ALLOWED',
  },
  {
    name: 'SQL text',
    query: {
      type: 'item',
      schema: {
        $WHERE: `itemnum = 'ITEM-1'`,
        itemnum: 'String',
      },
    },
    code: 'NOT_ALLOWED',
  },
  {
    name: 'nested SQL text',
    query: {
      type: 'item',
      schema: {
        itemspec: {
          $WHERE: '1=1',
          alnvalue: 'String',
        },
      },
    },
    code: 'NOT_ALLOWED',
  },
  {
    name: 'a method name as a type',
    query: {
      type: 'item',
      schema: {
        itemspec: 'MboSet',
      },
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'an inherited property as a type',
    query: {
      type: 'item',
      schema: {
        itemnum: 'constructor',
      },
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'an inherited property as an operator',
    query: {
      type: 'item',
      schema: {
        $WHERE: {
          itemid: {
            constructor: 1,
          },
        },
        itemnum: 'String',
      },
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'SQL in an attribute name',
    query: {
      type: 'item',
      schema: {
        $WHERE: {
          '1=1 or itemid': 1,
        },
        itemnum: 'String',
      },
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'SQL in an operator',
    query: {
      type: 'item',
      schema: {
        $WHERE: {
          itemid: {
            '> 0 or 1=': 1,
          },
        },
        itemnum: 'String',
      },
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'SQL in the object name',
    query: {
      type: 'item where 1=1',
      schema: {
        itemnum: 'String',
      },
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'unknown attributes',
    query: {
      type: 'item',
      schema: {
        missing: 'String',
      },
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'unknown attributes in conditions',
    query: {
      type: 'item',
      schema: {
        $WHERE: {
          missing: 1,
        },
        itemnum: 'String',
      },
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'calculated attributes in conditions',
    query: {
      type: 'item',
      schema: {
        $WHERE: {
          description_longdescription: 'x',
        },
        itemnum: 'String',
      },
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'encrypted attributes',
    query: {
      type: 'item',
      schema: {
        secret: 'String',
      },
    },
    code: 'NOT_ALLOWED',
  },
  {
    name: 'encrypted attributes in conditions',
    query: {
      type: 'item',
      schema: {
        $WHERE: {
          secret: {
            like: 's%',
          },
        },
        itemnum: 'String',
      },
    },
    code: 'NOT_ALLOWED',
  },
  {
    name: 'binary attributes',
    query: {
      type: 'imglib',
      schema: {
        image: 'String',
      },
    },
    code: 'NOT_ALLOWED',
  },
  {
    name: 'a date type for text',
    query: {
      type: 'item',
      schema: {
        itemnum: 'Date',
      },
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'text for a number',
    query: {
      type: 'item',
      schema: {
        $WHERE: {
          itemid: '1 or 1=1',
        },
        itemnum: 'String',
      },
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'impossible dates',
    query: {
      type: 'item',
      schema: {
        $WHERE: {
          expires: '2026-02-31',
        },
        itemnum: 'String',
      },
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'impossible times',
    query: {
      type: 'item',
      schema: {
        $WHERE: {
          statusdate: '2026-01-31T25:00:00Z',
        },
        itemnum: 'String',
      },
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'timestamps without a time zone',
    query: {
      type: 'item',
      schema: {
        $WHERE: {
          statusdate: '2026-01-31T08:00:00',
        },
        itemnum: 'String',
      },
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'empty lists',
    query: {
      type: 'item',
      schema: {
        $WHERE: {
          itemid: {
            in: [],
          },
        },
        itemnum: 'String',
      },
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'long lists',
    query: {
      type: 'item',
      schema: {
        $WHERE: {
          itemid: {
            in: new Array(501).fill(1),
          },
        },
        itemnum: 'String',
      },
    },
    code: 'LIMIT_EXCEEDED',
  },
  {
    name: 'a negative page',
    query: {
      type: 'item',
      schema: {
        itemnum: 'String',
      },
      from: -1,
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'a large page',
    query: {
      type: 'item',
      schema: {
        itemnum: 'String',
      },
      size: 501,
    },
    code: 'LIMIT_EXCEEDED',
  },
  {
    name: 'a distant page',
    query: {
      type: 'item',
      schema: {
        itemnum: 'String',
      },
      from: 10001,
    },
    code: 'LIMIT_EXCEEDED',
  },
  {
    name: 'deep nesting',
    query: {
      type: 'item',
      schema: {
        samestatus: {
          samestatus: {
            samestatus: {
              samestatus: {
                itemnum: 'String',
              },
            },
          },
        },
      },
    },
    code: 'LIMIT_EXCEEDED',
  },
  {
    name: 'unknown objects',
    query: {
      type: 'missing',
      schema: {
        itemnum: 'String',
      },
    },
    code: 'MAXIMO_ERROR',
  },
  {
    name: 'unknown actions',
    query: {
      action: 'constructor',
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'a sort direction with SQL',
    query: {
      type: 'item',
      schema: {
        $ORDER: {
          itemid: 'desc, 1',
        },
        itemnum: 'String',
      },
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'sorting by calculated attributes',
    query: {
      type: 'item',
      schema: {
        $ORDER: {
          description_longdescription: 'asc',
        },
        itemnum: 'String',
      },
    },
    code: 'INVALID_QUERY',
  },
  {
    name: 'sorting text',
    query: {
      type: 'item',
      schema: {
        $ORDER: 'itemnum desc',
        itemnum: 'String',
      },
    },
    code: 'INVALID_QUERY',
  },
];
