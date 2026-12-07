'use strict';

const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const REPORTS_FILE = path.join(DATA_DIR, 'reports.json');
const MAX_REPORTS = 250;
const REVIEW_STATUSES = new Set(['pending', 'shortlisted', 'reviewed', 'rejected']);

let cache = null;
let writeQueue = Promise.resolve();

async function load() {
  if (cache) return cache;
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(REPORTS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    cache = Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.warn('Could not read data/reports.json; starting with an empty store.', error.message);
    }
    cache = [];
  }
  return cache;
}

async function persist() {
  const payload = JSON.stringify(cache, null, 2);
  const tempFile = `${REPORTS_FILE}.${process.pid}.tmp`;
  const operation = writeQueue.then(async () => {
    await fs.writeFile(tempFile, payload, 'utf8');
    await fs.rename(tempFile, REPORTS_FILE);
  });
  writeQueue = operation.catch(() => {});
  await operation;
}

function newId() {
  return crypto.randomBytes(9).toString('base64url');
}

async function createReport(analysis) {
  await load();
  const now = new Date().toISOString();
  const report = {
    ...analysis,
    id: newId(),
    createdAt: now,
    review: { status: 'pending', updatedAt: now },
  };

  cache.unshift(report);
  if (cache.length > MAX_REPORTS) cache.length = MAX_REPORTS;
  await persist();
  return report;
}

async function getReport(id) {
  await load();
  return cache.find((report) => report.id === id) || null;
}

function summarize(report) {
  return {
    id: report.id,
    createdAt: report.createdAt,
    candidate: {
      name: report.candidate?.name || 'Candidate',
      headline: report.candidate?.headline || '',
      location: report.candidate?.location || '',
    },
    stats: report.stats || {},
    score: report.jobMatch?.score ?? null,
    verdict: report.jobMatch?.verdict ?? '',
    fileName: report.meta?.fileName || '',
    topSkills: (report.skills?.top || []).slice(0, 3),
    skills: [...new Set(Object.values(report.skills?.categories || {}).flat())],
    review: report.review || { status: 'pending' },
  };
}

async function listReports() {
  await load();
  return cache
    .slice()
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .map(summarize);
}

async function updateReview(id, status) {
  if (!REVIEW_STATUSES.has(status)) {
    const error = new Error('Invalid review status.');
    error.statusCode = 400;
    throw error;
  }
  await load();
  const report = cache.find((item) => item.id === id);
  if (!report) return null;
  report.review = { status, updatedAt: new Date().toISOString() };
  await persist();
  return report;
}

async function deleteReport(id) {
  await load();
  const index = cache.findIndex((report) => report.id === id);
  if (index === -1) return false;
  cache.splice(index, 1);
  await persist();
  return true;
}

module.exports = {
  createReport,
  getReport,
  listReports,
  updateReview,
  deleteReport,
  REVIEW_STATUSES,
};
