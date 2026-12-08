'use strict';

/*
 * End-to-end browser smoke test with Edge/Chrome over the DevTools protocol.
 * Requires the app to be running on http://localhost:3000.
 * Usage: node test/ui-smoke.js
 */

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');

const BASE = process.env.BASE_URL || 'http://localhost:3000';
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

const port = 9334;
const profileDir = path.join(process.env.TEMP || process.env.TMP || '.', `rl-smoke-${process.pid}`);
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

let createdReportId = null;
const failures = [];

function check(label, condition, detail = '') {
  if (condition) {
    console.log(`  PASS  ${label}`);
  } else {
    failures.push(label);
    console.log(`  FAIL  ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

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

    socket.addEventListener('open', () => resolve({ send, close: () => socket.close() }));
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

  async function evaluate(expression) {
    const result = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.text || 'Evaluation failed');
    }
    return result.result.value;
  }

  async function waitFor(expression, timeout = 8000) {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
      try {
        if (await evaluate(expression)) return true;
      } catch {
        // page is navigating
      }
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    return false;
  }

  console.log('\nLanding page');
  await send('Page.navigate', { url: `${BASE}/` });
  check('loads', await waitFor(`document.readyState === 'complete' && !!document.getElementById('sampleButton')`));

  const initialStore = await fetch(`${BASE}/api/reports`)
    .then((response) => response.json())
    .then((data) => data.reports || []);
  check(
    'recent briefs state matches store',
    await waitFor(
      initialStore.length === 0
        ? `document.getElementById('recentSection').hidden`
        : `!document.getElementById('recentSection').hidden && document.querySelectorAll('.recent-card').length > 0`
    ),
    `store=${initialStore.length}`
  );

  await evaluate(`document.getElementById('sampleButton').click()`);
  check(
    'sample loads into paste tab',
    await waitFor(
      `document.getElementById('resumeText').value.length > 200 && document.getElementById('tab-paste').getAttribute('aria-selected') === 'true'`
    )
  );
  const sampleState = await evaluate(`({
    resume: document.getElementById('resumeText').value.length,
    jd: document.getElementById('jobDescription').value.length,
    pastePanelVisible: !document.getElementById('panel-paste').hidden
  })`);
  check('sample resume text loaded', sampleState.resume > 200, String(sampleState.resume));
  check('sample job description loaded', sampleState.jd > 100, String(sampleState.jd));
  check('paste panel is visible', sampleState.pastePanelVisible === true);

  await evaluate(`document.getElementById('analyzeButton').click()`);
  check(
    'submission redirects to a report',
    await waitFor(`location.pathname.startsWith('/report/')`, 15000)
  );
  check(
    'report content renders',
    await waitFor(
      `!document.getElementById('reportContent').hidden && document.getElementById('candidateName').textContent.trim().length > 0`,
      15000
    )
  );

  const reportState = await evaluate(`({
    path: location.pathname,
    name: document.getElementById('candidateName').textContent.trim(),
    summary: document.getElementById('summaryText').textContent.trim().length,
    roles: document.querySelectorAll('#experienceList .timeline-item').length,
    skills: document.querySelectorAll('#skillCategories .chip').length,
    achievements: document.querySelectorAll('#achievementsList .achievement-item').length,
    probes: document.querySelectorAll('#probesList .probe-item').length,
    score: document.getElementById('scoreVerdict').textContent.trim(),
    highlighted: document.querySelectorAll('#sourceText mark').length,
    status: document.getElementById('reviewStatusPill').textContent.trim()
  })`);
  createdReportId = reportState.path.split('/').filter(Boolean).pop();
  check('candidate name shown', reportState.name === 'Jordan Ellis', reportState.name);
  check('summary shown', reportState.summary > 80, String(reportState.summary));
  check('experience timeline rendered', reportState.roles === 3, String(reportState.roles));
  check('skills rendered', reportState.skills >= 20, String(reportState.skills));
  check('achievements rendered', reportState.achievements === 6, String(reportState.achievements));
  check('interview probes rendered', reportState.probes >= 1, String(reportState.probes));
  check('job match verdict rendered', reportState.score.length > 0, reportState.score);
  check('source highlights rendered', reportState.highlighted >= 10, String(reportState.highlighted));
  check('initial review status is pending', /awaiting/i.test(reportState.status), reportState.status);

  const nextScanState = await evaluate(`({
    scan: document.querySelector('.next-scan a[href="/?tab=upload#analyzer"]')?.textContent.trim() || '',
    paste: document.querySelector('.next-scan a[href="/?tab=paste#analyzer"]')?.textContent.trim() || '',
    saved: document.querySelector('.next-scan a[href="/reports"]')?.textContent.trim() || ''
  })`);
  check('scan-another option shown after analysis', /scan another file/i.test(nextScanState.scan), nextScanState.scan);
  check('analyze-pasted option shown after analysis', /analyze pasted text/i.test(nextScanState.paste), nextScanState.paste);
  check('saved briefs link shown after analysis', /saved briefs/i.test(nextScanState.saved), nextScanState.saved);

  console.log('\nReviewer decision');
  await evaluate(`document.querySelector('[data-review="shortlisted"]').click()`);
  check(
    'shortlist saves and updates the pill',
    await waitFor(
      `document.getElementById('reviewStatusPill').textContent.trim().toLowerCase() === 'shortlisted'`
    )
  );
  const serverStatus = await evaluate(
    `fetch('/api/reports/${createdReportId}').then(r => r.json()).then(d => d.report.review.status)`
  );
  check('shortlist persists on the server', serverStatus === 'shortlisted', String(serverStatus));

  console.log('\nSaved briefs dashboard');
  await send('Page.navigate', { url: `${BASE}/reports` });
  check(
    'dashboard loads a row',
    await waitFor(
      `!document.getElementById('reportsList').hidden && document.querySelectorAll('.brief-row').length >= 1`,
      10000
    )
  );
  const dashboardState = await evaluate(`({
    rows: document.querySelectorAll('.brief-row').length,
    total: document.getElementById('summaryTotal').textContent,
    shortlisted: document.getElementById('summaryShortlisted').textContent
  })`);
  check('row count matches store', dashboardState.rows >= 1, String(dashboardState.rows));
  check('summary total matches rows', dashboardState.total === String(dashboardState.rows));
  check('shortlist total is not zero', Number(dashboardState.shortlisted) >= 1, dashboardState.shortlisted);

  await evaluate(`(() => {
    const input = document.getElementById('searchInput');
    input.value = 'jordan';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  const storeBeforeSearch = await fetch(`${BASE}/api/reports`)
    .then((response) => response.json())
    .then((data) => data.reports || []);
  const expectedMatches = storeBeforeSearch.filter((report) => [
    report.candidate?.name,
    report.candidate?.headline,
    report.candidate?.location,
    report.fileName,
    ...(report.topSkills || []),
    ...(report.skills || []),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .includes('jordan')).length;
  check(
    'search filters to matching candidates',
    await waitFor(`(() => {
      const rows = [...document.querySelectorAll('.brief-row')];
      return rows.length === ${expectedMatches} && ${expectedMatches} >= 1;
    })()`),
    `expected ${expectedMatches}`
  );

  await evaluate(`(() => {
    const input = document.getElementById('searchInput');
    input.value = 'zzzz-no-match';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  check(
    'empty search shows the no-match state',
    await waitFor(`!document.getElementById('emptyState').hidden && document.getElementById('emptyTitle').textContent.includes('No matching')`)
  );

  await evaluate(`document.getElementById('clearFiltersButton').click()`);
  check(
    'clear filters restores all rows',
    await waitFor(`document.querySelectorAll('.brief-row').length >= 1 && document.getElementById('searchInput').value === ''`)
  );

  console.log('\nPost-analysis links');
  await send('Page.navigate', { url: `${BASE}/?tab=paste#analyzer` });
  check(
    'paste link opens the paste tab',
    await waitFor(
      `document.readyState === 'complete' && document.getElementById('tab-paste')?.getAttribute('aria-selected') === 'true' && !document.getElementById('panel-paste').hidden`
    )
  );
  const linkState = await evaluate(`({ hash: location.hash, path: location.pathname + location.search })`);
  check('paste link targets the analyzer', linkState.hash === '#analyzer', linkState.hash);
}

main()
  .catch((error) => {
    failures.push(error.message);
    console.error('\nSmoke test error:', error);
  })
  .finally(async () => {
    if (createdReportId) {
      try {
        await fetch(`${BASE}/api/reports/${createdReportId}`, { method: 'DELETE' });
        console.log(`\nCleaned up test report ${createdReportId}`);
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
    if (failures.length) {
      console.log(`\n${failures.length} check(s) failed.`);
      process.exitCode = 1;
    } else {
      console.log('\nAll UI checks passed.');
    }
  });
