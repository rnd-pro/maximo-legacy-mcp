/** @typedef {import('../maximo/client.js').MaximoClient} MaximoClient */

/**
 * @typedef {object} ToolDefinition
 * @property {string} description
 * @property {Record<string, unknown>} inputSchema
 * @property {(client: MaximoClient, input: any) => Promise<object>} run
 */

const QUERY_SCHEMA_DESCRIPTION = `Attributes to read, with their types: String, Long, Double, Boolean, or Date. A nested object reads a relationship.
"$WHERE" holds conditions, and all of them must match. A plain value means "equal", and null means "empty". Operators: =, !=, <, <=, >, >=, like (text with % and _), in (list).
"$ORDER" sorts by attributes: "asc" or "desc".
Both work at every level. Dates are "2026-01-31" and times are "2026-01-31T08:00:00Z".
Example: {"$WHERE": {"status": {"in": ["APPR", "INPRG"]}, "reportdate": {">=": "2026-01-01"}}, "$ORDER": {"reportdate": "desc"}, "wonum": "String", "reportdate": "Date", "asset": {"description": "String"}}`;

const TYPE_PROPERTY = {
  type: 'string',
  description: 'Name of a Maximo object, such as WORKORDER, ASSET, SR, or PO.',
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
export const TOOLS = {
  maximo_status: {
    description: 'Check the connection to Maximo. Returns the Maximo version, the signed-in user, the server time zone, and the limits of the installed script.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    run: async (client) => ({
      url: client.url,
      ...await client.status(),
    }),
  },
  maximo_describe: {
    description: 'List the attributes and relationships of a Maximo object, with the types to use in maximo_query. Only attributes marked "searchable" work in "$WHERE" and "$ORDER". Large objects have hundreds of attributes, so use "search" when you know what you need. To find an object by its description, query the object MAXOBJECT (objectname, description).',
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
