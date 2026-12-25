import { FakeMaximo } from './fake-maximo.js';
import { buildScript } from '../../src/maximo/script-source.js';

const PORT = 7001;
const WRITE_ACCESS = {
  WORKORDER: [
    'create',
    'update',
  ],
  WORKLOG: [
    'create',
  ],
};

let maximo = await FakeMaximo.start('nashorn', PORT);
await maximo.installScript('MCPREAD', await buildScript('read'));
await maximo.installScript('MCPWRITE', (await buildScript('write')).replace('WRITE_ACCESS = {}', `WRITE_ACCESS = ${JSON.stringify(WRITE_ACCESS)}`));
console.log(`Fake Maximo is ready at ${maximo.url}/maximo. It accepts any login. Press Ctrl+C to stop.`);
