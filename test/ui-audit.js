'use strict';

/*
 * Responsive/readability audit over the Edge DevTools protocol.
 * Requires the app to be running (default http://localhost:3000).
 * Usage: node test/ui-audit.js
 */

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const WIDTHS = [320, 360, 390, 480, 768, 1024, 1440];
const EDGE_PATHS = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
];

const browserPath = EDGE_PATHS.find((candidate) => fs.existsSync(candidate));
if (!browserPath) {
  console.error('Could not find Edge or Chrome.');
  process.exit(1);
}

const port = 9336;
const profileDir = path.join(process.env.TEMP || process.env.TMP || '.', `rl-audit-${process.pid}`);
const browser = spawn(
  browserPath,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profileDir}`,
    '--window-size=1280,900',
    'about:blank',
  ],
  { stdio: 'ignore' }
);

let reportId = null;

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
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const targets = await fetchJson('/json/list');
      const page = targets.find((target) => target.type === 'page');
      if (page) return page;
    } catch {
      // not ready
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

async function createReport() {
  const sample = await fetch(`${BASE}/api/sample`).then((response) => response.json());
  const response = await fetch(`${BASE}/api/analyze`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      text: sample.resume,
      jobDescription: sample.jobDescription,
      fileName: 'Jordan_Ellis_Resume.txt',
    }),
  });
  const data = await response.json();
  reportId = data.report.id;
  return `/report/${reportId}`;
}

async function main() {
  const target = await waitForTarget();
  const { send } = await connect(target.webSocketDebuggerUrl);
  await send('Page.enable');
  await send('Runtime.enable');

  const reportPath = await createReport();
  const pages = [
    { label: 'Home', path: '/' },
    { label: 'Report', path: reportPath },
    { label: 'Dashboard', path: '/reports' },
  ];

  async function evaluate(expression) {
    const result = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
    });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text || 'Evaluation failed');
    return result.result.value;
  }

  const auditExpression = `(() => {
    const width = window.innerWidth;
    const visible = (element) => {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
    };
    const label = (element) => {
      const name = element.tagName.toLowerCase();
      const id = element.id ? '#' + element.id : '';
      const classes = typeof element.className === 'string' && element.className.trim()
        ? '.' + element.className.trim().split(/\\s+/).slice(0, 2).join('.')
        : '';
      const text = (element.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 42);
      return name + id + classes + (text ? ' — ' + text : '');
    };
    const all = [...document.querySelectorAll('body *')].filter(visible);

    const overflow = Math.max(0, document.documentElement.scrollWidth - width);
    const offenders = all
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        return rect.right > width + 1 || rect.left < -1;
      })
      .slice(0, 8)
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return label(element) + ' [' + Math.round(rect.left) + ',' + Math.round(rect.right) + ']';
      });

    const tiny = all
      .filter((element) => {
        const style = getComputedStyle(element);
        const text = (element.textContent || '').trim();
        if (!text || element.children.length > 0) return false;
        if (element.closest('.hero-visual, .cover-cover, .source-text')) return false;
        return parseFloat(style.fontSize) < 12;
      })
      .map((element) => {
        const style = getComputedStyle(element);
        return label(element) + ' @ ' + style.fontSize;
      });
    const tinyCount = tiny.length;

    const tap = [...document.querySelectorAll('button, a, input, select, textarea, summary, [role="button"]')]
      .filter(visible)
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        return rect.width < 40 || rect.height < 40;
      })
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return label(element) + ' [' + Math.round(rect.width) + 'x' + Math.round(rect.height) + ']';
      });

    return {
      width,
      overflow,
      offenders,
      tinyCount,
      tiny: tiny.slice(0, 8),
      tapCount: tap.length,
      tap: tap.slice(0, 8),
      bodyFont: getComputedStyle(document.body).fontSize,
      bodyLineHeight: getComputedStyle(document.body).lineHeight,
      scrollWidth: document.documentElement.scrollWidth,
    };
  })()`;

  for (const page of pages) {
    console.log(`\n=== ${page.label} (${page.path}) ===`);
    for (const width of WIDTHS) {
      await send('Emulation.setDeviceMetricsOverride', {
        width,
        height: 900,
        deviceScaleFactor: 1,
        mobile: width < 600,
      });
      await send('Page.navigate', { url: BASE + page.path });
      for (let attempt = 0; attempt < 40; attempt += 1) {
        const ready = await evaluate(
          `document.readyState === 'complete' && getComputedStyle(document.body).margin === '0px'`
        );
        if (ready) break;
        await new Promise((resolve) => setTimeout(resolve, 150));
      }
      await new Promise((resolve) => setTimeout(resolve, 250));
      const data = await evaluate(auditExpression);
      const flags = [];
      if (data.overflow > 0) flags.push(`OVERFLOW ${data.overflow}px`);
      if (data.offenders.length > 0) flags.push(`${data.offenders.length} offscreen`);
      if (data.tinyCount > 0) flags.push(`${data.tinyCount} tiny`);
      if (data.tapCount > 0) flags.push(`${data.tapCount} small targets`);
      console.log(
        `  ${String(width).padStart(4)}px | scroll ${data.scrollWidth} | body ${data.bodyFont}/${data.bodyLineHeight} | ${flags.length ? flags.join(' | ') : 'clean'}`
      );
      if (data.offenders.length) {
        console.log(`         overflow: ${data.offenders.join(' ; ')}`);
      }
      if (data.tiny.length) {
        console.log(`         tiny: ${data.tiny.join(' ; ')}`);
      }
      if (data.tap.length) {
        console.log(`         targets: ${data.tap.join(' ; ')}`);
      }
    }
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (reportId) {
      try {
        await fetch(`${BASE}/api/reports/${reportId}`, { method: 'DELETE' });
      } catch {
        // ignore
      }
    }
    browser.kill('SIGKILL');
    await new Promise((resolve) => setTimeout(resolve, 300));
    try {
      fs.rmSync(profileDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  });
