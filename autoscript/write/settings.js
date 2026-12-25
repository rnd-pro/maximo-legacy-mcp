// Settings for administrators.

// Objects that can be changed, with their allowed actions: 'create', 'update', 'delete'.
// Example: {WORKORDER: ['update'], WORKLOG: ['create']}. All other changes are refused.
/** @type {Record<string, string[]>} */
var WRITE_ACCESS = {};

var MAX_CHANGES = 20;
var MAX_LIST = 500;
// End of settings.
