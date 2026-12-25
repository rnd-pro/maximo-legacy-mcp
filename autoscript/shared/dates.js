var LOCAL_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
var LOCAL_TIME = /^(\d{2}):(\d{2}):(\d{2})$/;
var TIMESTAMP = /^((\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2}))(?:\.(\d{1,3}))?(?:Z|([+-])(\d{2}):(\d{2}))$/;

/** @type {Record<string, (date: Date) => string>} */
var DATE_FORMATS = {
  DATE: function (date) {
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  },
  DATETIME: function (date) {
    return date.toISOString();
  },
  TIME: function (date) {
    return pad(date.getHours()) + ':' + pad(date.getMinutes()) + ':' + pad(date.getSeconds());
  }
};

/**
 * @param {number} number
 */
function pad(number) {
  return (number < 10 ? '0' : '') + number;
}

/**
 * Midnight of the given day in the server time zone.
 * @param {any} value
 */
function parseLocalDate(value) {
  var parts = typeof value === 'string' && LOCAL_DATE.exec(value);
  if (!parts) {
    return null;
  }
  var date = new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]));
  return DATE_FORMATS.DATE(date) === value ? date : null;
}

/**
 * Reads the parts itself, because Rhino and Nashorn accept different formats in "new Date()".
 * @param {any} value
 */
function parseTimestamp(value) {
  var parts = typeof value === 'string' && TIMESTAMP.exec(value);
  if (!parts) {
    return null;
  }
  var milliseconds = Number(((parts[8] || '') + '000').slice(0, 3));
  var date = new Date(Date.UTC(Number(parts[2]), Number(parts[3]) - 1, Number(parts[4]), Number(parts[5]), Number(parts[6]), Number(parts[7]), milliseconds));
  if (date.toISOString().slice(0, 19) !== parts[1]) {
    return null;
  }
  var offset = parts[9] ? Number(parts[9] + '1') * (Number(parts[10]) * 60 + Number(parts[11])) : 0;
  return new Date(date.getTime() - offset * 60000);
}

/**
 * A time of day without a date, in the server time zone.
 * @param {any} value
 */
function parseTime(value) {
  var parts = typeof value === 'string' && LOCAL_TIME.exec(value);
  if (!parts) {
    return null;
  }
  var date = new Date(1970, 0, 1, Number(parts[1]), Number(parts[2]), Number(parts[3]));
  return DATE_FORMATS.TIME(date) === value ? date : null;
}

/**
 * @param {Date} date
 */
function toJavaDate(date) {
  return new Packages.java.util.Date(date.getTime());
}
