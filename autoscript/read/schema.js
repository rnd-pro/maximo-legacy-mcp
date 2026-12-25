/**
 * @param {string} name
 * @param {any} value
 * @param {number} fallback
 * @param {number} max
 */
function readLimit(name, value, fallback, max) {
  if (value === undefined) {
    return fallback;
  }
  if (!isInteger(value) || value < 0) {
    refuse('INVALID_QUERY', '"' + name + '" must be zero or a positive integer.');
  }
  if (value > max) {
    refuse('LIMIT_EXCEEDED', '"' + name + '" cannot be greater than ' + max + '.');
  }
  return value;
}

/**
 * Checks everything that does not need Maximo, before any data is opened.
 * @param {any} schema
 * @param {string} path
 * @param {number} depth
 * @returns {Selection}
 */
function parseSchema(schema, path, depth) {
  if (depth > MAX_DEPTH) {
    refuse('LIMIT_EXCEEDED', 'Relationships cannot be nested deeper than ' + MAX_DEPTH + ' levels.');
  }
  /** @type {Selection} */
  var selection = {
    path: path,
    where: has(schema, '$WHERE') ? schema.$WHERE : {},
    order: has(schema, '$ORDER') ? schema.$ORDER : {},
    fields: [],
    relations: [],
    sql: '',
    orderSql: '',
    ready: false
  };
  if (typeof selection.where === 'string' && !ALLOW_RAW_WHERE) {
    refuse('NOT_ALLOWED', 'SQL text in "$WHERE" is turned off. Use an object with conditions.');
  }
  if (typeof selection.where !== 'string' && !isObject(selection.where)) {
    refuse('INVALID_QUERY', '"$WHERE" must be an object with conditions.');
  }
  if (!isObject(selection.order)) {
    refuse('INVALID_QUERY', '"$ORDER" must be an object such as {"reportdate": "desc"}.');
  }
  Object.keys(schema).forEach(function (name) {
    var value = schema[name];
    if (name === '$WHERE' || name === '$ORDER') {
      return;
    }
    if (name.charAt(0) === '$') {
      refuse('NOT_ALLOWED', 'This script only reads data, and "' + name + '" is not available.');
    }
    checkName(name);
    if (isObject(value)) {
      selection.relations.push({
        name: name,
        selection: parseSchema(value, path ? path + '.' + name : name, depth + 1)
      });
    } else if (typeof value === 'string' && has(READERS, value)) {
      selection.fields.push({
        name: name,
        type: value,
        maxType: ''
      });
    } else {
      refuse('INVALID_QUERY', 'The type of "' + name + '" must be one of: ' + Object.keys(READERS).join(', ') + '.');
    }
  });
  return selection;
}
