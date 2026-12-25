/**
 * @param {string} object
 * @param {string} action
 */
function checkChange(object, action) {
  var allowed = Object.keys(WRITE_ACCESS).some(function (name) {
    var actions = WRITE_ACCESS[name];
    return name.toUpperCase() === object.toUpperCase() && Array.isArray(actions) && actions.indexOf(action) >= 0;
  });
  if (!allowed) {
    refuse('NOT_ALLOWED', 'The script does not allow to ' + action + ' ' + object.toUpperCase() + ' records.');
  }
}
