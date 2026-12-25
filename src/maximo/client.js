import { MaximoError } from './error.js';

/** @typedef {import('./config.js').MaximoConfig} MaximoConfig */
/** @typedef {import('../../types/read-script.js').ReadQuery} ReadQuery */
/** @typedef {import('../../types/read-script.js').ReadResult} ReadResult */
/** @typedef {import('../../types/read-script.js').ObjectDescription} ObjectDescription */
/** @typedef {import('../../types/read-script.js').ScriptStatus} ScriptStatus */

export class MaximoClient {
  /** @type {MaximoConfig} */
  #config;

  /** @type {Map<string, string>} */
  #cookies = new Map();

  /**
   * @param {MaximoConfig} config
   */
  constructor(config) {
    this.#config = config;
  }

  get url() {
    return this.#config.url;
  }

  /**
   * @param {ReadQuery} query
   * @returns {Promise<ReadResult>}
   */
  query(query) {
    return this.#call({
      action: 'query',
      ...query,
    });
  }

  /**
   * @param {string} type
   * @returns {Promise<ObjectDescription>}
   */
  describe(type) {
    return this.#call({
      action: 'describe',
      type,
    });
  }

  /**
   * @returns {Promise<ScriptStatus>}
   */
  status() {
    return this.#call({
      action: 'status',
    });
  }

  /**
   * @param {Record<string, unknown>} body
   */
  async #call(body) {
    let {
      response,
      text,
    } = await this.#send(JSON.stringify(body));
    this.#rememberCookies(response);
    this.#checkStatus(response, text);
    let result = parseObject(text);
    if (!result?.version) {
      throw this.#unexpectedContent(response);
    }
    if (result.error) {
      throw new MaximoError(result.error.code, result.error.message);
    }
    return result;
  }

  /**
   * @param {string} body
   */
  async #send(body) {
    let {
      authHeaders,
      scriptUrl,
      timeout,
    } = this.#config;
    /** @type {Record<string, string>} */
    let headers = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...authHeaders,
    };
    if (this.#cookies.size) {
      headers.Cookie = Array.from(this.#cookies, (cookie) => cookie.join('=')).join('; ');
    }
    try {
      let response = await fetch(scriptUrl, {
        method: 'POST',
        headers,
        body,
        // A redirect leads to a login page, and following it could send the login elsewhere.
        redirect: 'manual',
        signal: AbortSignal.timeout(timeout),
      });
      return {
        response,
        text: await response.text(),
      };
    } catch (error) {
      throw this.#connectionError(error);
    }
  }

  /**
   * Keeps the Maximo session, so that every call does not open a new one.
   * @param {Response} response
   */
  #rememberCookies(response) {
    for (let header of response.headers.getSetCookie()) {
      let pair = header.split(';', 1)[0];
      let separator = pair.indexOf('=');
      let name = pair.slice(0, separator).trim();
      let value = pair.slice(separator + 1).trim();
      if (value) {
        this.#cookies.set(name, value);
      } else {
        this.#cookies.delete(name);
      }
    }
  }

  /**
   * @param {Response} response
   * @param {string} text
   */
  #checkStatus(response, text) {
    if (response.ok) {
      return;
    }
    let isRedirect = response.status >= 300 && response.status < 400;
    if (isRedirect || response.status === 401) {
      throw this.#loginError();
    }
    if (response.status === 403) {
      throw new MaximoError('ACCESS_DENIED', `The Maximo user may not run the script ${this.#config.scriptName}.`);
    }
    if (response.status === 404) {
      throw new MaximoError('SCRIPT_NOT_FOUND', `Maximo has no script ${this.#config.scriptName} at ${this.url}.`);
    }
    let details = parseObject(text)?.Error?.message;
    throw new MaximoError('MAXIMO_ERROR', `Maximo returned status ${response.status}${details ? `: ${details}` : '.'}`);
  }

  /**
   * @param {Response} response
   */
  #unexpectedContent(response) {
    if (response.headers.get('content-type')?.includes('text/html')) {
      return this.#loginError();
    }
    return new MaximoError('INVALID_RESPONSE', `${this.#config.scriptName} is not the read script of this server, or its version is not supported.`);
  }

  #loginError() {
    this.#cookies.clear();
    return new MaximoError('LOGIN_FAILED', 'Maximo did not accept the login. Check the user, password or API key, and MAXIMO_AUTH.');
  }

  /**
   * @param {any} error
   */
  #connectionError(error) {
    if (error.name === 'TimeoutError') {
      return new MaximoError('TIMEOUT', `Maximo did not answer in ${this.#config.timeout / 1000} seconds. Use a narrower query.`);
    }
    // The original message can contain header values, so only the code is safe to show.
    return new MaximoError('CONNECTION_FAILED', `Cannot connect to ${this.url}: ${error.cause?.code || error.name}.`);
  }
}

/**
 * @param {string} text
 */
function parseObject(text) {
  try {
    let value = JSON.parse(text);
    return typeof value === 'object' ? value : null;
  } catch {
    return null;
  }
}
