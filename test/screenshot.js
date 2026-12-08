'use strict';

/*
 * Screenshot helper using the Edge DevTools protocol.
 * Usage: node test/screenshot.js <url> <outfile> [width] [full|viewport] [waitMs]
 */

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');

const EDGE_PATHS = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
];

const url = process.argv[2];
const outFile = process.argv[3];
const width = Number(process.argv[4] || 1440);
const mode = process.argv[5] || 'full';
const waitMs = Number(process.argv[6] || 1800);

if (!url || !outFile) {
  console.error('Usage: node test/screenshot.js <url> <outfile> [width] [full|viewport] [waitMs]');
  process.exit(1);
}

const browserPath = EDGE_PATHS.find((candidate) => fs.existsSync(candidate));
if (!browserPath) {
  console.error('Could not find Edge or Chrome.');
  process.exit(1);
}

const port = 9333;
const profileDir = path.join(process.env.TEMP || process.env.TMP || '.', `rl-shot-${process.pid}`);
const browser = spawn(
  browserPath,
  [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profileDir}`,
    '--window-size=1200,900',
    'about:blank',
  ],
  { stdio: 'ignore' }
);

function fetchJson(targetPath) {
  return new Promise((resolve, reject) => {
    http
      .get({ host: '127.0.0.1', port, path: targetPath }, (response) => {
        let body = '';
        response.setEncoding('utf8');
        response.on('data', (chunk) => {
          body += chunk;
        });
        response.on('end', () => {
          try {
            resolve(JSON.parse(body));
          } catch (error) {
            reject(error);
          }
        });
      })
      .on('error', reject);
  });
}

async function waitForTarget() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const targets = await fetchJson('/json/list');
      const page = targets.find((target) => target.type === 'page');
      if (page) return page;
    } catch {
      // browser not ready yet
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('DevTools endpoint did not become ready.');
}

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(wsUrl);
    const pending = new Map();
    let nextId = 1;

    socket.addEventListener('open', () => resolve({ send }));
    socket.addEventListener('error', reject);
    socket.addEventListener('message', (message) => {
      const payload = JSON.parse(message.data);
      if (!payload.id || !pending.has(payload.id)) return;
      const { resolve: done, reject: fail } = pending.get(payload.id);
      pending.delete(payload.id);
      if (payload.error) fail(new Error(payload.error.message));
      else done(payload.result);
    });

    function send(method, params = {}) {
      return new Promise((done, fail) => {
        const id = nextId++;
        pending.set(id, { resolve: done, reject: fail });
        socket.send(JSON.stringify({ id, method, params }));
      });
    }
  });
}

async function main() {
  const target = await waitForTarget();
  const { send } = await connect(target.webSocketDebuggerUrl);

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width,
    height: 900,
    deviceScaleFactor: 1,
    mobile: width < 600,
  });
  await send('Page.navigate', { url });
  await new Promise((resolve) => setTimeout(resolve, waitMs));

  if (new URL(url).hash && mode !== 'print') {
    await send('Runtime.evaluate', {
      expression: `(() => {
        const target = document.getElementById(location.hash.slice(1));
        if (target) {
          document.documentElement.style.scrollBehavior = 'auto';
          target.scrollIntoView({ block: 'center' });
        }
      })()`,
    });
    await new Promise((resolve) => setTimeout(resolve, 300));
  }

  if (mode === 'print') {
    await send('Emulation.setEmulatedMedia', { media: 'print' });
    await new Promise((resolve) => setTimeout(resolve, 400));
  }

  let clip;
  if (mode === 'full' || mode === 'print') {
    const metrics = await send('Page.getLayoutMetrics');
    const size = metrics.cssContentSize || metrics.contentSize;
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height: Math.ceil(size.height),
      deviceScaleFactor: 1,
      mobile: width < 600,
    });
    await new Promise((resolve) => setTimeout(resolve, 300));
    clip = { x: 0, y: 0, width, height: Math.ceil(size.height), scale: 1 };
  }

  const shotParams = { format: 'png' };
  if (clip) {
    shotParams.clip = clip;
    shotParams.captureBeyondViewport = true;
  }
  const shot = await send('Page.captureScreenshot', shotParams);
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, Buffer.from(shot.data, 'base64'));
  console.log(`Saved ${outFile} (${width}px, ${mode})`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      browser.kill('SIGKILL');
    } catch {
      // ignore
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
    try {
      fs.rmSync(profileDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  });
