// Runs every tests/*.test.mjs at once: NODE_PATH=$(npm root -g) node tests/run.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const files = fs.readdirSync(dir).filter(f => f.endsWith('.test.mjs'));
const codes = await Promise.all(files.map(f => new Promise(done => {
  let out = '';
  const p = spawn(process.execPath, [path.join(dir, f)], { env: process.env });
  p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { out += d; });
  p.on('close', c => { console.log(out); done(c); });
})));
process.exitCode = codes.some(Boolean) ? 1 : 0;
