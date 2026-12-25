/** @type {Record<string, string>} */
var FIELD_TYPES = {
  text: 'String',
  integer: 'Long',
  decimal: 'Double',
  flag: 'Boolean',
  date: 'Date',
  timestamp: 'Date'
};

/**
 * @param {string} maxType
 */
function findFieldType(maxType) {
  if (has(SEARCH_KINDS, maxType)) {
    return FIELD_TYPES[SEARCH_KINDS[maxType]];
  }
  return has(DATE_FORMATS, maxType) ? 'Date' : 'String';
}

/**
 * @param {any} info
 */
function listAttributes(info) {
  var attributes = [];
  var iterator = info.getAttributes();
  while (iterator.hasNext()) {
    var attribute = iterator.next();
    var maxType = String(attribute.getMaxType());
    if (!has(HIDDEN_TYPES, maxType)) {
      attributes.push({
        name: String(attribute.getAttributeName()),
        title: toText(attribute.getTitle()),
        type: findFieldType(maxType),
        maxType: maxType,
        searchable: canSearch(attribute),
        required: attribute.isRequired() ? true : false
      });
    }
  }
  return attributes;
}

/**
 * @param {any} info
 */
function listRelationships(info) {
  var relationships = [];
  var iterator = info.getRelationsInfo();
  while (iterator.hasNext()) {
    var relation = iterator.next();
    var object = String(relation.getDest());
    if (isAllowedObject(object)) {
      relationships.push({
        name: String(relation.getName()),
        object: object
      });
    }
  }
  return relationships;
}

/**
 * @param {any} query
 */
function runDescribe(query) {
  checkType(query);
  checkObject(query.type);
  var mboSet = openSet(query.type);
  try {
    var info = mboSet.getMboSetInfo();
    return {
      object: String(info.getObjectName()),
      description: toText(info.getDescription()),
      attributes: listAttributes(info),
      relationships: listRelationships(info)
    };
  } finally {
    mboSet.close();
  }
}

function runStatus() {
  var status = describeServer();
  status.allowedObjects = ALLOWED_OBJECTS;
  status.allowRawWhere = ALLOW_RAW_WHERE;
  status.defaultSize = DEFAULT_SIZE;
  status.maxSize = MAX_SIZE;
  return status;
}
