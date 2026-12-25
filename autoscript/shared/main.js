var VERSION = '1.0.0';

function parseRequest() {
  var query;
  try {
    query = JSON.parse(String(requestBody));
  } catch (error) {
    refuse('INVALID_QUERY', 'The request body must be valid JSON.');
  }
  if (!isObject(query)) {
    refuse('INVALID_QUERY', 'The query must be an object.');
  }
  return query;
}

function run() {
  var query = parseRequest();
  var name = has(query, 'action') ? query.action : DEFAULT_ACTION;
  if (typeof name !== 'string' || !has(ACTIONS, name)) {
    refuse('INVALID_QUERY', '"action" must be one of: ' + Object.keys(ACTIONS).join(', ') + '.');
  }
  var action = ACTIONS[name];
  Object.keys(query).forEach(function (key) {
    if (action.keys.indexOf(key) < 0) {
      refuse('INVALID_QUERY', 'Unknown query property: "' + key + '".');
    }
  });
  return action.run(query);
}

function respond() {
  var startedAt = Date.now();
  var response;
  try {
    response = run();
  } catch (error) {
    response = {
      error: describeError(error)
    };
  }
  response.version = VERSION;
  response.responseTime = Date.now() - startedAt;
  return JSON.stringify(response);
}
