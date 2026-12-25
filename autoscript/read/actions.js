var DEFAULT_ACTION = 'query';

/** @type {Record<string, { keys: string[], run: (query: any) => any }>} */
var ACTIONS = {
  query: {
    keys: [
      'action',
      'type',
      'schema',
      'from',
      'size'
    ],
    run: runQuery
  },
  describe: {
    keys: [
      'action',
      'type'
    ],
    run: runDescribe
  },
  status: {
    keys: [
      'action'
    ],
    run: runStatus
  }
};
