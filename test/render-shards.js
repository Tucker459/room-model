/* Runs render.test.js as three processes side by side; see SHARD in that file. */
const { spawn } = require('node:child_process');
const path = require('node:path');

const N = 3, file = path.join(__dirname, 'render.test.js');
const run = (i) => new Promise(resolve => {
  const p = spawn(process.execPath, ['--test', '--test-reporter=spec', file], { env: { ...process.env, SHARD: `${i}/${N}` } });
  let out = '';
  p.stdout.on('data', d => { out += d; });
  p.stderr.on('data', d => { out += d; });
  p.on('close', code => { console.log(out); resolve(code); });
});
Promise.all(Array.from({ length: N }, (_, i) => run(i + 1)))
  .then(codes => { process.exitCode = codes.some(Boolean) ? 1 : 0; });
