import { MaximoError } from './error.js';

/**
 * @typedef {object} MaximoConfig
 * @property {string} url Maximo address without credentials.
 * @property {string} scriptName
 * @property {string} scriptUrl
 * @property {Record<string, string>} authHeaders
 * @property {number} timeout Milliseconds.
 */

const DEFAULT_SCRIPT = 'MCPREAD';
const DEFAULT_TIMEOUT_SECONDS = 60;
const SCRIPT_NAME = /^[A-Za-z0-9_.-]+$/;
const HEADER_VALUE = /^[\x21-\x7e]+$/;

/** @type {Record<string, { route: string, headers: (env: NodeJS.ProcessEnv) => Record<string, string> }>} */
const AUTH_METHODS = {
  maxauth: {
    route: 'oslc',
    headers: (env) => ({
      MAXAUTH: encodeLogin(env),
    }),
  },
  basic: {
    route: 'oslc',
    headers: (env) => ({
      Authorization: `Basic ${encodeLogin(env)}`,
    }),
  },
  apikey: {
    route: 'api',
    headers: (env) => ({
      apikey: readApiKey(env),
    }),
  },
};

/**
 * @param {string} message
 */
function invalid(message) {
  return new MaximoError('INVALID_CONFIG', message);
}

/**
 * @param {NodeJS.ProcessEnv} env
 * @param {string} name
 */
function requireSetting(env, name) {
  let value = env[name];
  if (!value) {
    throw invalid(`Set ${name}.`);
  }
  return value;
}

/**
 * @param {NodeJS.ProcessEnv} env
 */
function encodeLogin(env) {
  let login = `${requireSetting(env, 'MAXIMO_USER')}:${requireSetting(env, 'MAXIMO_PASSWORD')}`;
  return Buffer.from(login).toString('base64');
}

/**
 * @param {NodeJS.ProcessEnv} env
 */
function readApiKey(env) {
  let key = requireSetting(env, 'MAXIMO_API_KEY');
  if (!HEADER_VALUE.test(key)) {
    throw invalid('MAXIMO_API_KEY contains spaces or characters that are not allowed.');
  }
  return key;
}

/**
 * @param {string} text
 */
function parseUrl(text) {
  let url = URL.parse(text);
  if (!url || !/^https?:$/.test(url.protocol)) {
    throw invalid('MAXIMO_URL must be an address such as https://maximo.example.com/maximo.');
  }
  if (url.username || url.password) {
    throw invalid('Remove the login from MAXIMO_URL. Use MAXIMO_USER and MAXIMO_PASSWORD.');
  }
  let path = url.pathname.replace(/\/+$/, '') || '/maximo';
  return url.origin + path;
}

/**
 * @param {NodeJS.ProcessEnv} env
 * @returns {MaximoConfig}
 */
export function readConfig(env) {
  let url = parseUrl(requireSetting(env, 'MAXIMO_URL'));
  let method = env.MAXIMO_AUTH || (env.MAXIMO_API_KEY ? 'apikey' : 'maxauth');
  if (!Object.hasOwn(AUTH_METHODS, method)) {
    throw invalid(`MAXIMO_AUTH must be one of: ${Object.keys(AUTH_METHODS).join(', ')}.`);
  }
  let auth = AUTH_METHODS[method];
  let scriptName = env.MAXIMO_READ_SCRIPT || DEFAULT_SCRIPT;
  if (!SCRIPT_NAME.test(scriptName)) {
    throw invalid('MAXIMO_READ_SCRIPT must be the name of an automation script.');
  }
  let timeoutSeconds = Number(env.MAXIMO_TIMEOUT || DEFAULT_TIMEOUT_SECONDS);
  if (!(timeoutSeconds > 0)) {
    throw invalid('MAXIMO_TIMEOUT must be a number of seconds.');
  }
  return {
    url,
    scriptName,
    scriptUrl: `${url}/${auth.route}/script/${scriptName}?lean=1`,
    authHeaders: auth.headers(env),
    timeout: timeoutSeconds * 1000,
  };
}
