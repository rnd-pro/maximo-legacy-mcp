import { MaximoConnection } from './connection.js';
import { MaximoError } from './error.js';

/** @typedef {import('./config.js').MaximoConfig} MaximoConfig */
/** @typedef {import('./config.js').ScriptAddress} ScriptAddress */
/** @typedef {import('../../types/read-script.js').ReadQuery} ReadQuery */
/** @typedef {import('../../types/read-script.js').ReadResult} ReadResult */
/** @typedef {import('../../types/read-script.js').ObjectDescription} ObjectDescription */
/** @typedef {import('../../types/read-script.js').ScriptStatus} ScriptStatus */
/** @typedef {import('../../types/write-script.js').ChangeResult} ChangeResult */
/** @typedef {import('../../types/write-script.js').CreateRequest} CreateRequest */
/** @typedef {import('../../types/write-script.js').DeleteRequest} DeleteRequest */
/** @typedef {import('../../types/write-script.js').UpdateRequest} UpdateRequest */
/** @typedef {import('../../types/write-script.js').WriteStatus} WriteStatus */

export class MaximoClient {
  /** @type {MaximoConfig} */
  #config;

  /** @type {MaximoConnection} */
  #connection;

  /**
   * @param {MaximoConfig} config
   */
  constructor(config) {
    this.#config = config;
    this.#connection = new MaximoConnection(config);
  }

  get url() {
    return this.#config.url;
  }

  get canWrite() {
    return this.#config.writeScript !== null;
  }

  /**
   * @param {ReadQuery} query
   * @returns {Promise<ReadResult>}
   */
  query(query) {
    return this.#call(this.#config.readScript, {
      action: 'query',
      ...query,
    });
  }

  /**
   * @param {string} type
   * @returns {Promise<ObjectDescription>}
   */
  describe(type) {
    return this.#call(this.#config.readScript, {
      action: 'describe',
      type,
    });
  }

  /**
   * @returns {Promise<ScriptStatus>}
   */
  status() {
    return this.#call(this.#config.readScript, {
      action: 'status',
    });
  }

  /**
   * @returns {Promise<WriteStatus>}
   */
  writeStatus() {
    return this.#call(this.#writeScript(), {
      action: 'status',
    });
  }

  /**
   * @param {CreateRequest} request
   */
  create(request) {
    return this.#change('create', request);
  }

  /**
   * @param {UpdateRequest} request
   */
  update(request) {
    return this.#change('update', request);
  }

  /**
   * @param {DeleteRequest} request
   */
  delete(request) {
    return this.#change('delete', request);
  }

  #writeScript() {
    if (!this.#config.writeScript) {
      throw new MaximoError('NOT_ALLOWED', 'Changing data is turned off. Set MAXIMO_WRITE_SCRIPT to turn it on.');
    }
    return this.#config.writeScript;
  }

  /**
   * Never repeats a request, because a change without an answer can still be made.
   * @param {string} action
   * @param {CreateRequest | DeleteRequest} request
   * @returns {Promise<ChangeResult>}
   */
  async #change(action, request) {
    try {
      return await this.#call(this.#writeScript(), {
        action,
        ...request,
      });
    } catch (error) {
      if (error instanceof MaximoError && error.mayHaveRun) {
        throw new MaximoError('RESULT_UNKNOWN', `${error.message} The change may have been made. Read the records before you try again.`);
      }
      throw error;
    }
  }

  /**
   * @param {ScriptAddress} script
   * @param {Record<string, unknown>} body
   */
  async #call(script, body) {
    let {
      status,
      ok,
      content,
    } = await this.#connection.send(script.url, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    if (status === 403) {
      throw new MaximoError('ACCESS_DENIED', `The Maximo user may not run the script ${script.name}.`);
    }
    if (status === 404) {
      throw new MaximoError('SCRIPT_NOT_FOUND', `Maximo has no script ${script.name} at ${this.url}.`);
    }
    if (!ok) {
      let details = content?.Error?.message;
      throw new MaximoError('MAXIMO_ERROR', `Maximo returned status ${status}${details ? `: ${details}` : '.'}`, true);
    }
    if (!content?.version) {
      throw new MaximoError('INVALID_RESPONSE', `${script.name} is not a script of this server, or its version is not supported.`, true);
    }
    if (content.error) {
      throw new MaximoError(content.error.code, content.error.message);
    }
    return content;
  }
}
