/** @type {Record<string, string>} */
var FIELD_TYPE_BY_BINDER = {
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
  if (has(BINDER_BY_TYPE, maxType)) {
    return FIELD_TYPE_BY_BINDER[BINDER_BY_TYPE[maxType]];
  }
  return has(DATE_FORMATS, maxType) ? 'Date' : 'String';
}

/**
 * Java strings can be null, and Rhino returns them as objects.
 * @param {any} text
 */
function toText(text) {
  return text === null ? '' : String(text);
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
        searchable: canSearch(attribute)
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
  var versions = Packages.psdi.server.MXServer.getMXServer().getMXServerVersion();
  var maximoVersion = [];
  for (var index = 0; index < versions.length; index++) {
    maximoVersion.push(toText(versions[index]));
  }
  return {
    maximoVersion: maximoVersion,
    engine: typeof Java === 'undefined' ? 'Rhino' : 'Nashorn',
    javaVersion: toText(Packages.java.lang.System.getProperty('java.version')),
    timeZone: toText(Packages.java.util.TimeZone.getDefault().getID()),
    user: toText(request.getUserInfo().getUserName()),
    canWrite: false,
    allowedObjects: ALLOWED_OBJECTS,
    allowRawWhere: ALLOW_RAW_WHERE,
    defaultSize: DEFAULT_SIZE,
    maxSize: MAX_SIZE
  };
}
