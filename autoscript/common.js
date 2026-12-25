var NAME = /^[A-Za-z][A-Za-z0-9_]*$/;

/**
 * @param {string} code
 * @param {string} message
 * @returns {never}
 */
function refuse(code, message) {
  /** @type {Error & { code?: string }} */
  var error = new Error(message);
  error.code = code;
  throw error;
}

/**
 * @param {object} object
 * @param {string} key
 */
function has(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

/**
 * @param {any} value
 */
function isObject(value) {
  return Object.prototype.toString.call(value) === '[object Object]';
}

/**
 * @param {any} value
 */
function isInteger(value) {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value;
}

/**
 * @param {string} name
 */
function checkName(name) {
  if (!NAME.test(name)) {
    refuse('INVALID_QUERY', 'Invalid name: "' + name + '".');
  }
}

/**
 * @param {string} name
 */
function isAllowedObject(name) {
  return !ALLOWED_OBJECTS.length || ALLOWED_OBJECTS.some(function (allowed) {
    return allowed.toUpperCase() === name.toUpperCase();
  });
}

/**
 * @param {string} name
 */
function checkObject(name) {
  if (!isAllowedObject(name)) {
    refuse('NOT_ALLOWED', 'Object "' + name.toUpperCase() + '" cannot be read. Allowed objects: ' + ALLOWED_OBJECTS.join(', ') + '.');
  }
}

/**
 * Finds the Maximo exception. Rhino keeps it in a property, and Nashorn wraps it when it passes through a callback.
 * @param {any} error
 */
function findJavaError(error) {
  var outer = error.javaException || error;
  if (typeof outer.getMessage !== 'function') {
    return null;
  }
  for (var cause = outer; cause; cause = cause.getCause()) {
    if (cause instanceof Packages.psdi.util.MXException) {
      return cause;
    }
  }
  return outer;
}

/**
 * @param {any} error
 */
function describeError(error) {
  if (error.code) {
    return {
      code: error.code,
      message: error.message
    };
  }
  var javaError = findJavaError(error);
  return {
    code: javaError ? 'MAXIMO_ERROR' : 'SCRIPT_ERROR',
    message: String(javaError ? javaError.getMessage() : error.message)
  };
}
