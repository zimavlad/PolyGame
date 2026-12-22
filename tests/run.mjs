// Runs every tests/*.test.mjs, two files at a time (each opens four pages; more of them starve the game clock): NODE_PATH=$(npm root -g) node tests/run.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const files = fs.readdirSync(dir).filter(f => f.endsWith('.test.mjs'));
const codes = [], queue = files.slice();
const one = f => new Promise(done => {
  let out = '';
  const p = spawn(process.execPath, [path.join(dir, f)], { env: process.env });
  p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { out += d; });
  p.on('close', c => { console.log(out); codes.push(c); done(); });
});
await Promise.all([0, 1].map(async () => { while (queue.length) await one(queue.shift()); }));
process.exitCode = codes.some(Boolean) ? 1 : 0;
