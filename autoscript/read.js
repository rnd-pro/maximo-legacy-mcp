/** @type {Record<string, (mbo: any, field: Field) => string | number | boolean>} */
var READERS = {
  String: function (mbo, field) {
    return String(mbo.getString(field.name));
  },
  Long: function (mbo, field) {
    return Number(mbo.getLong(field.name));
  },
  Double: function (mbo, field) {
    return Number(mbo.getDouble(field.name));
  },
  Boolean: function (mbo, field) {
    return mbo.getBoolean(field.name) ? true : false;
  },
  Date: function (mbo, field) {
    return DATE_FORMATS[field.maxType](new Date(Number(mbo.getDate(field.name).getTime())));
  }
};

var recordCount = 0;
/** @type {string[]} */
var truncated = [];

/**
 * @param {any} info
 * @param {Field} field
 */
function checkField(info, field) {
  field.maxType = String(findAttribute(info, field.name).getMaxType());
  if (field.type === 'Date' && !has(DATE_FORMATS, field.maxType)) {
    refuse('INVALID_QUERY', 'Attribute "' + field.name + '" is not a date.');
  }
}

/**
 * Checks names against Maximo metadata once per selection.
 * @param {any} mboSet
 * @param {Selection} selection
 */
function applySelection(mboSet, selection) {
  if (!selection.ready) {
    var info = mboSet.getMboSetInfo();
    checkObject(String(info.getObjectName()));
    checkAttributes(info, selection.fields.map(function (field) {
      return field.name;
    }));
    selection.fields.forEach(function (field) {
      checkField(info, field);
    });
    selection.sql = typeof selection.where === 'string' ? selection.where : buildSql(info, selection.where);
    // Relationships keep the order defined in Maximo, unless the query sets one.
    if (!selection.path || Object.keys(selection.order).length) {
      selection.orderSql = buildOrder(info, selection.order);
    }
    selection.ready = true;
  }
  if (selection.sql) {
    mboSet.setWhere(selection.sql);
  }
  if (selection.orderSql) {
    mboSet.setOrderBy(selection.orderSql);
  }
  if (selection.sql || selection.orderSql) {
    mboSet.reset();
  }
}

/**
 * @param {any} mbo
 * @param {Selection} selection
 */
function readRecord(mbo, selection) {
  recordCount++;
  if (recordCount > MAX_RECORDS) {
    refuse('LIMIT_EXCEEDED', 'The response has more than ' + MAX_RECORDS + ' records. Reduce "size" or the relationships.');
  }
  /** @type {Record<string, unknown>} */
  var record = {};
  selection.fields.forEach(function (field) {
    record[field.name] = mbo.isNull(field.name) ? null : READERS[field.type](mbo, field);
  });
  selection.relations.forEach(function (relation) {
    record[relation.name] = readRelated(mbo.getMboSet(relation.name), relation.selection);
  });
  return record;
}

/**
 * @param {any} mboSet
 * @param {Selection} selection
 * @param {number} from
 * @param {number} size
 */
function readRecords(mboSet, selection, from, size) {
  var records = [];
  for (var index = from; index < from + size; index++) {
    var mbo = mboSet.getMbo(index);
    if (!mbo) {
      break;
    }
    records.push(readRecord(mbo, selection));
  }
  return records;
}

/**
 * @param {any} mboSet
 * @param {Selection} selection
 */
function readRelated(mboSet, selection) {
  try {
    applySelection(mboSet, selection);
    var records = readRecords(mboSet, selection, 0, MAX_RELATED);
    if (records.length === MAX_RELATED && mboSet.getMbo(MAX_RELATED) && truncated.indexOf(selection.path) < 0) {
      truncated.push(selection.path);
    }
    return records;
  } finally {
    mboSet.close();
  }
}

/**
 * @param {string} type
 */
function openSet(type) {
  return Packages.psdi.server.MXServer.getMXServer().getMboSet(type, request.getUserInfo());
}

/**
 * @param {any} query
 */
function runQuery(query) {
  checkType(query);
  if (!isObject(query.schema)) {
    refuse('INVALID_QUERY', '"schema" must be an object with the attributes to read.');
  }
  var from = readLimit('from', query.from, 0, MAX_FROM);
  var size = readLimit('size', query.size, DEFAULT_SIZE, MAX_SIZE);
  var selection = parseSchema(query.schema, '', 0);
  if (size > 0 && !selection.fields.length && !selection.relations.length) {
    refuse('INVALID_QUERY', 'Select at least one attribute, or set "size" to 0 to get only the count.');
  }
  var mboSet = openSet(query.type);
  try {
    applySelection(mboSet, selection);
    return {
      data: readRecords(mboSet, selection, from, size),
      count: Number(mboSet.count()),
      truncated: truncated
    };
  } finally {
    mboSet.close();
  }
}
