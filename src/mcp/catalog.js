/** @typedef {import('../maximo/client.js').MaximoClient} MaximoClient */

/**
 * @typedef {object} ToolDefinition
 * @property {string} description
 * @property {Record<string, unknown>} inputSchema
 * @property {import('@modelcontextprotocol/server').ToolAnnotations} annotations
 * @property {(client: MaximoClient, input: any) => Promise<object>} run
 */

const CONDITIONS_DESCRIPTION = 'All conditions must match. A plain value means "equal", and null means "empty". Operators: =, !=, <, <=, >, >=, like (text with % and _), in (list).';
const DATES_DESCRIPTION = 'Dates are "2026-01-31" and times are "2026-01-31T08:00:00Z".';

const QUERY_SCHEMA_DESCRIPTION = `Attributes to read, with their types: String, Long, Double, Boolean, or Date. A nested object reads a relationship.
"$WHERE" holds conditions. ${CONDITIONS_DESCRIPTION}
"$ORDER" sorts by attributes: "asc" or "desc".
Both work at every level. ${DATES_DESCRIPTION}
Example: {"$WHERE": {"status": {"in": ["APPR", "INPRG"]}, "reportdate": {">=": "2026-01-01"}}, "$ORDER": {"reportdate": "desc"}, "wonum": "String", "reportdate": "Date", "asset": {"description": "String"}}`;

const TYPE_PROPERTY = {
  type: 'string',
  description: 'Name of a Maximo object, such as WORKORDER, ASSET, SR, or PO.',
};

const WHERE_PROPERTY = {
  type: 'object',
  minProperties: 1,
  description: `Conditions that select the records, such as {"wonum": "1001", "status": "WAPPR"}. ${CONDITIONS_DESCRIPTION} Include the current value of what you change, so that a newer change by someone else is not lost.`,
};

const EXPECTED_COUNT_PROPERTY = {
  type: 'integer',
  minimum: 1,
  description: 'How many records the conditions match, from a maximo_query with the same conditions. If the number differs, nothing is changed.',
};

const VALUES_PROPERTY = {
  type: 'object',
  minProperties: 1,
  description: `Attribute values by name. They are set in the given order. null clears a value. ${DATES_DESCRIPTION} A list of objects adds records to a relationship, such as {"worklog": [{"description": "Checked"}]}.`,
};

const CHANGE_RESULT_DESCRIPTION = 'Returns the unique ID and key attributes of the records. After an error nothing is changed, except for RESULT_UNKNOWN: then read the records before you try again.';

const READ_ONLY = {
  readOnlyHint: true,
  openWorldHint: true,
};

/**
 * @template {{ name: string }} T
 * @param {T[]} items
 * @param {string} search
 */
function filterByText(items, search) {
  let text = search.toLowerCase();
  return items.filter((item) => Object.values(item).some((value) => String(value).toLowerCase().includes(text)));
}

/** @type {Record<string, ToolDefinition>} */
export const READ_TOOLS = {
  maximo_status: {
    description: 'Check the connection to Maximo. Returns the Maximo version, the signed-in user, the server time zone, the limits of the installed scripts, and what can be changed.',
    annotations: READ_ONLY,
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    run: async (client) => ({
      url: client.url,
      ...await client.status(),
      canWrite: client.canWrite,
      ...client.canWrite ? await client.writeStatus() : {},
    }),
  },
  maximo_describe: {
    description: 'List the attributes and relationships of a Maximo object, with the types to use in maximo_query. Only attributes marked "searchable" work in "$WHERE" and "$ORDER". Large objects have hundreds of attributes, so use "search" when you know what you need. To find an object by its description, query the object MAXOBJECT (objectname, description).',
    annotations: READ_ONLY,
    inputSchema: {
      type: 'object',
      properties: {
        type: TYPE_PROPERTY,
        search: {
          type: 'string',
          description: 'Return only attributes and relationships that contain this text in the name, title, or type.',
        },
      },
      required: [
        'type',
      ],
      additionalProperties: false,
    },
    run: async (client, input) => {
      let description = await client.describe(input.type);
      if (!input.search) {
        return description;
      }
      return {
        ...description,
        attributes: filterByText(description.attributes, input.search),
        relationships: filterByText(description.relationships, input.search),
      };
    },
  },
  maximo_query: {
    description: 'Read records of a Maximo object, with conditions, sorting, related records, and paging. Returns "data", "count" of all matching records, and "truncated" with relationships that were cut. Call maximo_describe first when you are not sure about names.',
    annotations: READ_ONLY,
    inputSchema: {
      type: 'object',
      properties: {
        type: TYPE_PROPERTY,
        schema: {
          type: 'object',
          description: QUERY_SCHEMA_DESCRIPTION,
        },
        from: {
          type: 'integer',
          minimum: 0,
          description: 'Position of the first record. Starts at 0.',
        },
        size: {
          type: 'integer',
          minimum: 0,
          description: 'Number of records to return. 0 returns only the count.',
        },
      },
      required: [
        'type',
        'schema',
      ],
      additionalProperties: false,
    },
    run: (client, input) => client.query(input),
  },
};

/** @type {Record<string, ToolDefinition>} */
export const WRITE_TOOLS = {
  maximo_create: {
    description: `Create one Maximo record, with related records if needed. Leave out numbers and defaults that Maximo fills in itself. ${CHANGE_RESULT_DESCRIPTION}`,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
    inputSchema: {
      type: 'object',
      properties: {
        type: TYPE_PROPERTY,
        values: VALUES_PROPERTY,
      },
      required: [
        'type',
        'values',
      ],
      additionalProperties: false,
    },
    run: (client, input) => client.create(input),
  },
  maximo_update: {
    description: `Change attributes of the records that match the conditions. ${CHANGE_RESULT_DESCRIPTION}`,
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: true,
    },
    inputSchema: {
      type: 'object',
      properties: {
        type: TYPE_PROPERTY,
        where: WHERE_PROPERTY,
        values: VALUES_PROPERTY,
        expectedCount: EXPECTED_COUNT_PROPERTY,
      },
      required: [
        'type',
        'where',
        'values',
        'expectedCount',
      ],
      additionalProperties: false,
    },
    run: (client, input) => client.update(input),
  },
  maximo_delete: {
    description: `Delete the records that match the conditions. ${CHANGE_RESULT_DESCRIPTION}`,
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: true,
    },
    inputSchema: {
      type: 'object',
      properties: {
        type: TYPE_PROPERTY,
        where: WHERE_PROPERTY,
        expectedCount: EXPECTED_COUNT_PROPERTY,
      },
      required: [
        'type',
        'where',
        'expectedCount',
      ],
      additionalProperties: false,
    },
    run: (client, input) => client.delete(input),
  },
};
