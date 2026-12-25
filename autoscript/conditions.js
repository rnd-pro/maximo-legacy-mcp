/** @type {Record<string, string>} */
var OPERATORS = {
  '=': '=',
  '!=': '<>',
  '<': '<',
  '<=': '<=',
  '>': '>',
  '>=': '>=',
  like: 'like'
};

/** @type {Record<string, (format: any, position: number, value: any, column: Column) => void>} */
var BINDERS = {
  text: function (format, position, value, column) {
    requireValue(typeof value === 'string', column, 'a string');
    format.setObject(position, column.object, column.name, value);
  },
  integer: function (format, position, value, column) {
    requireValue(isInteger(value), column, 'an integer');
    format.setLong(position, value);
  },
  decimal: function (format, position, value, column) {
    requireValue(typeof value === 'number', column, 'a number');
    format.setDouble(position, value);
  },
  flag: function (format, position, value, column) {
    requireValue(typeof value === 'boolean', column, 'true or false');
    format.setBoolean(position, value);
  },
  date: function (format, position, value, column) {
    var date = requireValue(parseLocalDate(value), column, 'a date such as "2026-01-31"');
    format.setDate(position, toJavaDate(date));
  },
  timestamp: function (format, position, value, column) {
    var date = requireValue(parseLocalDate(value) || parseTimestamp(value), column, 'a time such as "2026-01-31T08:00:00Z", or a date');
    format.setTimestamp(position, toJavaDate(date));
  }
};

/** @type {Record<string, string>} */
var BINDER_BY_TYPE = {
  ALN: 'text',
  UPPER: 'text',
  LOWER: 'text',
  GL: 'text',
  INTEGER: 'integer',
  SMALLINT: 'integer',
  BIGINT: 'integer',
  DECIMAL: 'decimal',
  FLOAT: 'decimal',
  AMOUNT: 'decimal',
  DURATION: 'decimal',
  YORN: 'flag',
  DATE: 'date',
  DATETIME: 'timestamp'
};

/**
 * @template T
 * @param {T} valid
 * @param {Column} column
 * @param {string} expected
 * @returns {NonNullable<T>}
 */
function requireValue(valid, column, expected) {
  if (!valid) {
    return refuse('INVALID_QUERY', 'A condition for "' + column.name + '" needs ' + expected + '.');
  }
  return valid;
}

/**
 * @param {any} attribute
 */
function canSearch(attribute) {
  return attribute.isPersistent() && has(BINDER_BY_TYPE, String(attribute.getMaxType()));
}

/**
 * @param {any} info
 * @param {string} name
 * @returns {Column}
 */
function findColumn(info, name) {
  checkName(name);
  var attribute = findAttribute(info, name);
  if (!canSearch(attribute)) {
    refuse('INVALID_QUERY', 'Attribute "' + name + '" cannot be used in "$WHERE" or "$ORDER".');
  }
  return {
    object: String(info.getObjectName()),
    name: name,
    sqlName: String(attribute.getEntityColumnName()),
    maxType: String(attribute.getMaxType())
  };
}

/**
 * @param {any} info
 * @param {Record<string, any>} conditions
 */
function buildSql(info, conditions) {
  /** @type {string[]} */
  var parts = [];
  /** @type {{ column: Column, value: any }[]} */
  var bindings = [];

  /**
   * @param {Column} column
   * @param {any} value
   */
  function parameter(column, value) {
    bindings.push({
      column: column,
      value: value
    });
    return ':' + bindings.length;
  }

  /**
   * @param {Column} column
   * @param {string} operator
   * @param {any} value
   */
  function addPart(column, operator, value) {
    if (operator === 'like') {
      requireValue(BINDER_BY_TYPE[column.maxType] === 'text', column, 'a text attribute to use "like"');
    }
    if (value === null && (operator === '=' || operator === '!=')) {
      parts.push(column.sqlName + (operator === '=' ? ' is null' : ' is not null'));
    } else if (has(OPERATORS, operator)) {
      parts.push(column.sqlName + ' ' + OPERATORS[operator] + ' ' + parameter(column, value));
    } else if (operator === 'in') {
      requireValue(Array.isArray(value) && value.length > 0, column, 'a list with values to use "in"');
      if (value.length > MAX_LIST) {
        refuse('LIMIT_EXCEEDED', 'A list cannot have more than ' + MAX_LIST + ' values.');
      }
      parts.push(column.sqlName + ' in (' + value.map(function (/** @type {any} */ item) {
        return parameter(column, item);
      }).join(', ') + ')');
    } else {
      refuse('INVALID_QUERY', 'Unknown operator: "' + operator + '".');
    }
  }

  Object.keys(conditions).forEach(function (name) {
    var column = findColumn(info, name);
    var condition = conditions[name];
    if (!isObject(condition)) {
      addPart(column, '=', condition);
      return;
    }
    var operators = Object.keys(condition);
    requireValue(operators.length > 0, column, 'a value or an operator');
    operators.forEach(function (operator) {
      addPart(column, operator, condition[operator]);
    });
  });

  if (!parts.length) {
    return '';
  }
  var format = new Packages.psdi.mbo.SqlFormat(request.getUserInfo(), parts.join(' and '));
  bindings.forEach(function (binding, index) {
    BINDERS[BINDER_BY_TYPE[binding.column.maxType]](format, index + 1, binding.value, binding.column);
  });
  return String(format.format());
}
