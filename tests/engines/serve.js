import { FakeMaximo } from './fake-maximo.js';
import { buildReadScript } from '../../src/maximo/script-source.js';

const PORT = 7001;

let maximo = await FakeMaximo.start('nashorn', PORT);
await maximo.installScript('MCPREAD', await buildReadScript());
console.log(`Fake Maximo is ready at ${maximo.url}/maximo. It accepts any login. Press Ctrl+C to stop.`);
