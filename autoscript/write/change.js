/**
 * Rhino and Nashorn choose differently between Java methods with the same name, so the parameters are part of the name.
 * @type {Record<string, string>}
 */
var SETTERS = {
  text: 'setValue(java.lang.String,java.lang.String)',
  integer: 'setValue(java.lang.String,long)',
  decimal: 'setValue(java.lang.String,double)',
  flag: 'setValue(java.lang.String,boolean)',
  date: 'setValue(java.lang.String,java.util.Date)',
  time: 'setValue(java.lang.String,java.util.Date)',
  timestamp: 'setValue(java.lang.String,java.util.Date)'
};

/**
 * Attribute types that can be changed but do not work in conditions.
 * @type {Record<string, string>}
 */
var VALUE_ONLY_KINDS = {
  CLOB: 'text',
  LONGALN: 'text',
  TIME: 'time'
};

var changeCount = 0;
/** @type {any[]} */
var openSets = [];

function countChange() {
  changeCount++;
  if (changeCount > MAX_CHANGES) {
    refuse('LIMIT_EXCEEDED', 'One request cannot change more than ' + MAX_CHANGES + ' records.');
  }
}

/**
 * @param {any} mboSet
 */
function keepOpen(mboSet) {
  openSets.push(mboSet);
  return mboSet;
}

/**
 * Closes related sets before their owners. Changes that were not saved are lost.
 */
function closeSets() {
  while (openSets.length) {
    openSets.pop().close();
  }
}

/**
 * @param {any} query
 * @param {string} name
 */
function readObject(query, name) {
  var value = query[name];
  requireValue(isObject(value) && Object.keys(value).length > 0, name, 'an object with at least one attribute');
  return value;
}

/**
 * @param {any} mbo
 * @param {any} info
 * @param {string} name
 * @param {any} value
 */
function writeValue(mbo, info, name, value) {
  var maxType = String(findAttribute(info, name).getMaxType());
  if (value === null) {
    mbo.setValueNull(name);
    return;
  }
  var kind = has(SEARCH_KINDS, maxType) ? SEARCH_KINDS[maxType] : VALUE_ONLY_KINDS[maxType];
  if (!kind) {
    refuse('NOT_ALLOWED', 'Attribute "' + name + '" has the type ' + maxType + ', which cannot be changed.');
  }
  mbo[SETTERS[kind]](name, convertValue(kind, value, name));
}

/**
 * Sets attributes in the given order, because Maximo rules can depend on it. A list adds records to a relationship.
 * @param {any} mbo
 * @param {any} info
 * @param {Record<string, any>} values
 */
function writeRecord(mbo, info, values) {
  countChange();
  Object.keys(values).forEach(function (name) {
    checkName(name);
    if (Array.isArray(values[name])) {
      addRelated(mbo, name, values[name]);
    } else {
      writeValue(mbo, info, name, values[name]);
    }
  });
}

/**
 * @param {any} mbo
 * @param {string} name
 * @param {any[]} records
 */
function addRelated(mbo, name, records) {
  var related = keepOpen(mbo.getMboSet(name));
  var info = related.getMboSetInfo();
  checkChange(String(info.getObjectName()), 'create');
  records.forEach(function (values) {
    requireValue(isObject(values), name, 'a list of objects');
    writeRecord(related.addAtEnd(), info, values);
  });
}

/**
 * Returns the unique ID and the key attributes, so that the record can be found again.
 * @param {any} mbo
 * @param {any} info
 */
function identify(mbo, info) {
  /** @type {Record<string, string | number | null>} */
  var identity = {};
  var names = [];
  var uniqueId = info.getUniqueIDName();
  if (uniqueId) {
    names.push(String(uniqueId));
  }
  var keys = info.getKeyAttributes();
  for (var index = 0; index < keys.length; index++) {
    names.push(String(keys[index]));
  }
  names.forEach(function (name) {
    var kind = SEARCH_KINDS[String(info.getMboValueInfo(name).getMaxType())];
    if (mbo.isNull(name)) {
      identity[name] = null;
    } else {
      identity[name] = kind === 'integer' ? Number(mbo.getLong(name)) : String(mbo.getString(name));
    }
  });
  return identity;
}

/**
 * Finds the records to change. The number must be known in advance, so that a wrong condition changes nothing.
 * @param {any} query
 * @param {string} action
 * @param {(mbo: any, info: any) => void} change
 */
function changeRecords(query, action, change) {
  checkType(query);
  checkChange(query.type, action);
  var where = readObject(query, 'where');
  var expected = query.expectedCount;
  requireValue(isInteger(expected) && expected > 0, 'expectedCount', 'the number of records that you want to ' + action);
  if (expected > MAX_CHANGES) {
    refuse('LIMIT_EXCEEDED', 'One request cannot change more than ' + MAX_CHANGES + ' records.');
  }
  var mboSet = keepOpen(openSet(query.type));
  var info = mboSet.getMboSetInfo();
  mboSet.setWhere(buildSql(info, where));
  mboSet.reset();
  var records = [];
  var count = Number(mboSet.count());
  for (var index = 0; count === expected && index < count; index++) {
    var mbo = mboSet.getMbo(index);
    if (!mbo) {
      count = index;
      break;
    }
    records.push(identify(mbo, info));
    change(mbo, info);
  }
  if (count !== expected) {
    refuse('COUNT_MISMATCH', 'The conditions match ' + count + ' records, not ' + expected + '. Nothing was changed.');
  }
  mboSet.save();
  return {
    records: records,
    changeCount: changeCount
  };
}

/**
 * @param {any} query
 */
function runCreate(query) {
  checkType(query);
  checkChange(query.type, 'create');
  var values = readObject(query, 'values');
  var mboSet = keepOpen(openSet(query.type));
  var info = mboSet.getMboSetInfo();
  var mbo = mboSet.add();
  writeRecord(mbo, info, values);
  var record = identify(mbo, info);
  mboSet.save();
  return {
    records: [
      record
    ],
    changeCount: changeCount
  };
}

/**
 * @param {any} query
 */
function runUpdate(query) {
  var values = readObject(query, 'values');
  return changeRecords(query, 'update', function (mbo, info) {
    writeRecord(mbo, info, values);
  });
}

/**
 * @param {any} query
 */
function runDelete(query) {
  return changeRecords(query, 'delete', function (mbo) {
    countChange();
    // Older engines do not accept the reserved word after a dot.
    mbo['delete']();
  });
}

function runStatus() {
  var status = describeServer();
  status.writeAccess = WRITE_ACCESS;
  status.maxChanges = MAX_CHANGES;
  return status;
}

/**
 * @param {(query: any) => any} run
 */
function closeAfter(run) {
  return function (/** @type {any} */ query) {
    try {
      return run(query);
    } finally {
      closeSets();
    }
  };
}
