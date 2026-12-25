/**
 * Checks a value from the request and prepares it for a Java method.
 * @type {Record<string, (value: any, name: string) => any>}
 */
var CONVERTERS = {
  text: function (value, name) {
    requireValue(typeof value === 'string', name, 'a string');
    return value;
  },
  integer: function (value, name) {
    requireValue(isInteger(value), name, 'an integer');
    return value;
  },
  decimal: function (value, name) {
    requireValue(typeof value === 'number' && isFinite(value), name, 'a number');
    return value;
  },
  flag: function (value, name) {
    requireValue(typeof value === 'boolean', name, 'true or false');
    return value;
  },
  date: function (value, name) {
    return toJavaDate(requireValue(parseLocalDate(value), name, 'a date such as "2026-01-31"'));
  },
  time: function (value, name) {
    return toJavaDate(requireValue(parseTime(value), name, 'a time such as "08:30:00"'));
  },
  timestamp: function (value, name) {
    return toJavaDate(requireValue(parseLocalDate(value) || parseTimestamp(value), name, 'a time such as "2026-01-31T08:00:00Z", or a date'));
  }
};

/**
 * @param {string} kind
 * @param {any} value
 * @param {string} name
 */
function convertValue(kind, value, name) {
  return CONVERTERS[kind](value, name);
}
