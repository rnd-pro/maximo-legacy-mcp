import { existsSync, readFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { LIBRARIES } from './downloads.js';

const MIN_JAVA_VERSION = 17;
const CACHE = join(import.meta.dirname, '../../.engines');

export const LIBRARY_DIR = join(CACHE, 'lib');
export const CLASSES_DIR = join(CACHE, 'classes');
export const JAVA_DIR = join(CACHE, 'jdk');

export const CLASSPATH = [
  CLASSES_DIR,
  ...LIBRARIES.map((library) => join(LIBRARY_DIR, library.file)),
].join(delimiter);

const DOWNLOADED_JAVA_HOME = process.platform === 'darwin' ? join(JAVA_DIR, 'Contents/Home') : JAVA_DIR;

/**
 * Finds a suitable JDK: JAVA_HOME first, then the downloaded one.
 * @returns {string | undefined}
 */
export function findJavaHome() {
  return [
    process.env.JAVA_HOME,
    DOWNLOADED_JAVA_HOME,
  ].find((home) => home && javaVersion(home) >= MIN_JAVA_VERSION);
}

/**
 * @param {string} home
 */
function javaVersion(home) {
  let releaseFile = join(home, 'release');
  if (!existsSync(releaseFile)) {
    return 0;
  }
  let version = readFileSync(releaseFile, 'utf8').match(/^JAVA_VERSION="(\d+)/m);
  return version ? Number(version[1]) : 0;
}
