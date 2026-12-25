var DIRECTIONS = {
  asc: true,
  desc: true
};

/**
 * Adds the unique ID at the end, so that pages never overlap when other values are equal.
 * @param {any} info
 * @param {Record<string, any>} order
 */
function buildOrder(info, order) {
  var parts = Object.keys(order).map(function (name) {
    if (typeof order[name] !== 'string' || !has(DIRECTIONS, order[name])) {
      refuse('INVALID_QUERY', 'The order of "' + name + '" must be "asc" or "desc".');
    }
    return findColumn(info, name).sqlName + ' ' + order[name];
  });
  var uniqueId = info.getUniqueIDName();
  if (uniqueId) {
    parts.push(String(info.getMboValueInfo(uniqueId).getEntityColumnName()) + ' asc');
  }
  return parts.join(', ');
}
