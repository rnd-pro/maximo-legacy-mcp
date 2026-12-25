import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, globSync } from 'node:fs';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { JAVA_ARCHIVES, LIBRARIES } from './downloads.js';
import { CLASSES_DIR, CLASSPATH, JAVA_DIR, LIBRARY_DIR, findJavaHome } from './runtime.js';

let run = promisify(execFile);

/**
 * @param {{ url: string, sha256: string }} source
 * @param {string} path
 */
async function download(source, path) {
  if (existsSync(path)) {
    return;
  }
  console.log(`Downloading ${source.url}`);
  let response = await fetch(source.url);
  if (!response.ok) {
    throw new Error(`Download failed with status ${response.status}: ${source.url}`);
  }
  let content = Buffer.from(await response.arrayBuffer());
  let actual = createHash('sha256').update(content).digest('hex');
  if (actual !== source.sha256) {
    throw new Error(`Checksum mismatch for ${source.url}: expected ${source.sha256}, received ${actual}`);
  }
  await mkdir(dirname(path), {
    recursive: true,
  });
  let partial = `${path}.partial`;
  await writeFile(partial, content);
  await rename(partial, path);
}

/**
 * @param {string} path
 */
async function remove(path) {
  await rm(path, {
    force: true,
    recursive: true,
  });
}

async function installJava() {
  if (findJavaHome()) {
    return;
  }
  let platform = `${process.platform}-${process.arch}`;
  let source = JAVA_ARCHIVES[platform];
  if (!source) {
    throw new Error(`No Java download for ${platform}. Install JDK 17 or newer and set JAVA_HOME.`);
  }
  let archive = `${JAVA_DIR}.tar.gz`;
  let unpacked = `${JAVA_DIR}.partial`;
  await download(source, archive);
  await remove(unpacked);
  await remove(JAVA_DIR);
  await mkdir(unpacked);
  await run('tar', [
    '-xzf',
    archive,
    '-C',
    unpacked,
    '--strip-components=1',
  ]);
  await rename(unpacked, JAVA_DIR);
  await rm(archive);
}

async function compile() {
  let javaHome = findJavaHome();
  if (!javaHome) {
    throw new Error('The downloaded JDK is not usable.');
  }
  let sources = globSync(join(import.meta.dirname, 'java/**/*.java'));
  await remove(CLASSES_DIR);
  await run(join(javaHome, 'bin/javac'), [
    '-encoding',
    'UTF-8',
    '-cp',
    CLASSPATH,
    '-d',
    CLASSES_DIR,
    ...sources,
  ]);
}

await Promise.all([
  installJava(),
  ...LIBRARIES.map((library) => download(library, join(LIBRARY_DIR, library.file))),
]);
await compile();
