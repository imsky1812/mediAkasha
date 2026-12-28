// Starts the app's local server, runs all five parts side by side in hidden browsers, and stops the server again.
import { spawn } from 'node:child_process';
const server = spawn(process.execPath, ['tools/serve.mjs'], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 800));
const codes = await Promise.all(['flow', 'safety', 'hindi', 'lotus', 'away'].map((f) => new Promise((done) => spawn(process.execPath, [`tests/app/${f}.mjs`], { stdio: 'inherit' }).on('exit', (c) => done(c ?? 1)))));
server.kill(); process.exit(Math.max(...codes));
