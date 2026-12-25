import { MaximoError } from './error.js';

/** @typedef {import('./config.js').MaximoConfig} MaximoConfig */

/** The request did not reach Maximo. */
const NOT_SENT = [
  'EAI_AGAIN',
  'ECONNREFUSED',
  'ENOTFOUND',
  'UND_ERR_CONNECT_TIMEOUT',
];

/** Signs in to one Maximo and keeps its session. */
export class MaximoConnection {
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

  /**
   * Never repeats a request. A login that Maximo refuses is an error, and other answers go to the caller.
   * @param {string} url
   * @param {{ method: string, headers?: Record<string, string>, body?: string }} request
   */
  async send(url, request) {
    let answer = await this.#fetch(url, request);
    this.#rememberCookies(answer.response);
    let {
      status,
      headers,
    } = answer.response;
    let isRedirect = status >= 300 && status < 400;
    let isPage = answer.response.ok && headers.get('content-type')?.includes('text/html');
    if (isRedirect || status === 401 || isPage) {
      this.#cookies.clear();
      throw new MaximoError('LOGIN_FAILED', 'Maximo did not accept the login. Check the user, password or API key, and MAXIMO_AUTH.');
    }
    return {
      status,
      ok: answer.response.ok,
      content: parseObject(answer.text),
    };
  }

  /**
   * @param {string} url
   * @param {{ method: string, headers?: Record<string, string>, body?: string }} request
   */
  async #fetch(url, request) {
    let {
      authHeaders,
      timeout,
    } = this.#config;
    /** @type {Record<string, string>} */
    let headers = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...request.headers,
      ...authHeaders,
    };
    if (this.#cookies.size) {
      headers.Cookie = Array.from(this.#cookies, (cookie) => cookie.join('=')).join('; ');
    }
    try {
      let response = await fetch(url, {
        method: request.method,
        headers,
        body: request.body,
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
   * @param {any} error
   */
  #connectionError(error) {
    if (error.name === 'TimeoutError') {
      return new MaximoError('TIMEOUT', `Maximo did not answer in ${this.#config.timeout / 1000} seconds.`, true);
    }
    // The original message can contain header values, so only the code is safe to show.
    let code = error.cause?.code || error.name;
    return new MaximoError('CONNECTION_FAILED', `The connection to ${this.#config.url} failed: ${code}.`, !NOT_SENT.includes(code));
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
