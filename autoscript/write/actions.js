var DEFAULT_ACTION = '';

/** @type {Record<string, { keys: string[], run: (query: any) => any }>} */
var ACTIONS = {
  create: {
    keys: [
      'action',
      'type',
      'values'
    ],
    run: closeAfter(runCreate)
  },
  update: {
    keys: [
      'action',
      'type',
      'where',
      'values',
      'expectedCount'
    ],
    run: closeAfter(runUpdate)
  },
  'delete': {
    keys: [
      'action',
      'type',
      'where',
      'expectedCount'
    ],
    run: closeAfter(runDelete)
  },
  status: {
    keys: [
      'action'
    ],
    run: runStatus
  }
};
