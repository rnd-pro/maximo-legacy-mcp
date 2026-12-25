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
    format.setObject(position, column.object, column.name, value);
  },
  integer: function (format, position, value) {
    format.setLong(position, value);
  },
  decimal: function (format, position, value) {
    format.setDouble(position, value);
  },
  flag: function (format, position, value) {
    format.setBoolean(position, value);
  },
  date: function (format, position, value) {
    format.setDate(position, value);
  },
  timestamp: function (format, position, value) {
    format.setTimestamp(position, value);
  }
};

/**
 * Attribute types that work in conditions.
 * @type {Record<string, string>}
 */
var SEARCH_KINDS = {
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
 * @param {any} attribute
 */
function canSearch(attribute) {
  return attribute.isPersistent() && has(SEARCH_KINDS, String(attribute.getMaxType()));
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
      requireValue(SEARCH_KINDS[column.maxType] === 'text', column.name, 'a text type to use "like"');
    }
    if (value === null && (operator === '=' || operator === '!=')) {
      parts.push(column.sqlName + (operator === '=' ? ' is null' : ' is not null'));
    } else if (has(OPERATORS, operator)) {
      parts.push(column.sqlName + ' ' + OPERATORS[operator] + ' ' + parameter(column, value));
    } else if (operator === 'in') {
      requireValue(Array.isArray(value) && value.length > 0, column.name, 'a list with values to use "in"');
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
    requireValue(operators.length > 0, column.name, 'a value or an operator');
    operators.forEach(function (operator) {
      addPart(column, operator, condition[operator]);
    });
  });

  if (!parts.length) {
    return '';
  }
  var format = new Packages.psdi.mbo.SqlFormat(request.getUserInfo(), parts.join(' and '));
  bindings.forEach(function (binding, index) {
    var kind = SEARCH_KINDS[binding.column.maxType];
    BINDERS[kind](format, index + 1, convertValue(kind, binding.value, binding.column.name), binding.column);
  });
  return String(format.format());
}
