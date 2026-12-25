var HIDDEN_TYPES = {
  BLOB: true,
  CRYPTO: true,
  CRYPTOX: true
};

/**
 * @param {any} query
 */
function checkType(query) {
  if (typeof query.type !== 'string') {
    refuse('INVALID_QUERY', '"type" must be the name of a Maximo object.');
  }
  checkName(query.type);
}

/**
 * Reports all unknown names together, so that an agent can fix them in one step.
 * @param {any} info
 * @param {string[]} names
 */
function checkAttributes(info, names) {
  var missing = names.filter(function (name) {
    return !info.getMboValueInfo(name);
  });
  if (missing.length) {
    refuse('INVALID_QUERY', String(info.getObjectName()) + ' has no attribute "' + missing.join('", "') + '".');
  }
}

/**
 * @param {any} info
 * @param {string} name
 */
function findAttribute(info, name) {
  checkAttributes(info, [
    name
  ]);
  var attribute = info.getMboValueInfo(name);
  if (has(HIDDEN_TYPES, String(attribute.getMaxType()))) {
    refuse('NOT_ALLOWED', 'Attribute "' + name + '" contains encrypted or binary data.');
  }
  return attribute;
}
