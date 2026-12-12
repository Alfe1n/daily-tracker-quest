import { spawn } from 'node:child_process';
import { createReadStream, existsSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as wait } from 'node:timers/promises';

const host = '127.0.0.1';
const port = 5173;
const origin = 'http://' + host + ':' + port;
const base = '/daily-tracker-quest/';
const build = fileURLToPath(new URL('../dist/', import.meta.url));
const marker = 'daily-tracker-quest-production';
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};

function serve() {
  const server = createServer(async (request, response) => {
    if (request.headers.host !== host + ':' + port) { response.writeHead(403).end(); return; }
    let path;
    try {
      const url = new URL(request.url, origin);
      if (url.origin !== origin) { response.writeHead(403).end(); return; }
      path = url.pathname;
    } catch { response.writeHead(400).end(); return; }
    if (path === '/__dtq/status' && request.method === 'GET') {
      response.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' }).end(marker);
      return;
    }
    if (path === '/__dtq/stop' && request.method === 'POST' && request.headers['x-dtq-control'] === 'stop') {
      response.writeHead(204, { Connection: 'close' }).end();
      server.close();
      return;
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') { response.writeHead(405).end(); return; }
    if (path === '/' || path === base.slice(0, -1)) { response.writeHead(302, { Location: base }).end(); return; }
    const relative = path.slice(base.length) || 'index.html';
    if (!path.startsWith(base) || !/^(?:assets\/)?[\w-]+(?:\.[\w-]+)+$/.test(relative)) {
      response.writeHead(404).end();
      return;
    }
    const file = join(build, relative);
    try {
      const info = await stat(file);
      if (!info.isFile()) { response.writeHead(404).end(); return; }
      response.writeHead(200, {
        'Content-Type': types[extname(file)] ?? 'application/octet-stream',
        'Content-Length': info.size,
        'Cache-Control': relative.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
      });
      if (request.method === 'HEAD') response.end();
      else {
        const stream = createReadStream(file);
        stream.on('error', () => response.destroy());
        response.on('close', () => stream.destroy());
        stream.pipe(response);
      }
    } catch { response.writeHead(404).end(); }
  });
  server.on('error', error => { console.error(error.message); process.exitCode = 1; });
  server.listen(port, host);
}

async function status() {
  try {
    const reply = await fetch(origin + '/__dtq/status', { signal: AbortSignal.timeout(800) });
    return reply.ok && await reply.text() === marker ? 'running' : 'occupied';
  } catch (error) {
    return error.cause?.code === 'ECONNREFUSED' ? 'free' : 'occupied';
  }
}

function detached(command, args) {
  const child = spawn(command, args, { detached: true, windowsHide: true, stdio: 'ignore' });
  child.unref();
  return child;
}

async function openEdge() {
  const edge = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA]
    .filter(Boolean).map(folder => join(folder, 'Microsoft', 'Edge', 'Application', 'msedge.exe')).find(existsSync);
  if (!edge) throw new Error('Microsoft Edge was not found. Open ' + origin + base + ' in Edge manually.');
  const child = detached(edge, [origin + base]);
  await new Promise((resolve, reject) => { child.once('spawn', resolve); child.once('error', reject); });
}

async function launch(args) {
  if (args[0] === 'stop') {
    if (await status() !== 'running') { console.log('The Daily Tracker Quest production server is stopped.'); return; }
    const reply = await fetch(origin + '/__dtq/stop', {
      method: 'POST', headers: { 'X-DTQ-Control': 'stop' }, signal: AbortSignal.timeout(1500),
    });
    if (!reply.ok) throw new Error('Could not stop the Daily Tracker Quest server.');
    console.log('Daily Tracker Quest server stopped.');
    return;
  }
  if (!existsSync(join(build, 'index.html'))) throw new Error('Run npm ci and npm run build before the first launch.');
  let current = await status();
  if (current === 'free') {
    const child = detached(process.execPath, [fileURLToPath(import.meta.url), '--serve']);
    await new Promise((resolve, reject) => { child.once('spawn', resolve); child.once('error', reject); });
    for (let attempt = 0; attempt < 20 && current === 'free'; attempt++) {
      await wait(100);
      current = await status();
    }
  }
  if (current !== 'running') throw new Error(origin + ' is unavailable. Stop the development server or other process using this port, then retry.');
  console.log('Daily Tracker Quest is running at ' + origin + base);
  if (!args.includes('--no-open')) await openEdge();
}

const args = process.argv.slice(2);
if (args[0] === '--serve') serve();
else launch(args).catch(error => { console.error(error.message); process.exitCode = 1; });
