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
