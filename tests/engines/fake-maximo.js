import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { join } from 'node:path';
import { CLASSPATH, findJavaHome } from './runtime.js';

/** @typedef {'rhino' | 'nashorn'} EngineName */
/** @typedef {{ event: string, object: string, detail: string }} JournalEntry */

/** @type {EngineName[]} */
export const ENGINES = [
  'rhino',
  'nashorn',
];

/** Differs from UTC, so that tests notice time zone mistakes. */
const TIME_ZONE = 'America/New_York';

export class FakeMaximo {
  #process;

  /**
   * @param {import('node:child_process').ChildProcess} serverProcess
   * @param {string} url
   */
  constructor(serverProcess, url) {
    this.#process = serverProcess;
    this.url = url;
  }

  /**
   * @param {EngineName} engine
   * @param {number} [port] A free port by default.
   */
  static async start(engine, port = 0) {
    let javaHome = findJavaHome();
    if (!javaHome) {
      throw new Error('Run "npm run engines:setup" first.');
    }
    let serverProcess = spawn(join(javaHome, 'bin/java'), [
      `-Duser.timezone=${TIME_ZONE}`,
      '-cp',
      CLASSPATH,
      'bench.FakeMaximo',
      engine,
      String(port),
    ], {
      stdio: [
        'pipe',
        'pipe',
        'inherit',
      ],
    });
    let activePort = await Promise.race([
      once(serverProcess.stdout, 'data').then((values) => String(values[0]).trim()),
      once(serverProcess, 'exit').then((values) => {
        throw new Error(`Fake Maximo stopped during start with code ${values[0]}.`);
      }),
    ]);
    return new FakeMaximo(serverProcess, `http://127.0.0.1:${activePort}`);
  }

  async stop() {
    let exited = once(this.#process, 'exit');
    this.#process.stdin?.end();
    await exited;
  }

  /**
   * @param {string} name
   * @param {string} source
   */
  async installScript(name, source) {
    await this.#post(`/bench/scripts/${name}`, source);
  }

  /** Restores the sample data and clears the journal. */
  async reset() {
    await this.#post('/bench/reset');
  }

  /**
   * @param {string} name
   * @param {unknown} query
   */
  async callScript(name, query) {
    return JSON.parse(await this.#post(`/maximo/oslc/script/${name}`, JSON.stringify(query)));
  }

  /**
   * Lists what the script did with Maximo objects since the last reset.
   * @param {string} [event]
   * @returns {Promise<JournalEntry[]>}
   */
  async journal(event) {
    let text = await (await fetch(`${this.url}/bench/journal`)).text();
    let entries = text.split('\n').filter(Boolean).map((line) => {
      let parts = line.split('\t');
      return {
        event: parts[0],
        object: parts[1],
        detail: parts[2],
      };
    });
    return event ? entries.filter((entry) => entry.event === event) : entries;
  }

  /**
   * @param {string} path
   * @param {string} [body]
   */
  async #post(path, body = '') {
    let response = await fetch(this.url + path, {
      method: 'POST',
      body,
    });
    let text = await response.text();
    if (!response.ok) {
      throw new Error(`${path} returned ${response.status}: ${text}`);
    }
    return text;
  }
}
