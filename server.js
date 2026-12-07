'use strict';

const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs/promises');

const { parseResume, ParseError } = require('./lib/parseFile');
const { analyzeResume } = require('./lib/analyze');
const store = require('./lib/store');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const SAMPLE_RESUME = path.join(__dirname, 'samples', 'sample-resume.txt');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
});

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; base-uri 'self'; form-action 'self'"
  );
  next();
});

app.use(express.json({ limit: '2mb' }));
app.use(express.static(PUBLIC_DIR, { extensions: ['html'] }));

const SAMPLE_JOB_DESCRIPTION = `Senior Product Designer (5+ years)

We are looking for a Senior Product Designer to lead end-to-end design for our patient experience team. You will own discovery, user research, prototyping, and usability testing, and partner closely with product managers and engineers to ship accessible, high-impact products.

Requirements
- 5+ years of product design experience
- Expert in Figma and design systems
- Strong user research, prototyping, and usability testing skills
- Experience with accessibility and A/B testing
- Excellent stakeholder management and communication
- HTML/CSS literacy is a plus`;

function sendError(res, error) {
  const status = error.statusCode || 500;
  if (status >= 500) console.error(error);
  res.status(status).json({
    error: status >= 500 ? 'Something went wrong while analyzing the resume.' : error.message,
  });
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true, name: 'ResumeLens', time: new Date().toISOString() });
});

app.get('/api/sample', async (req, res, next) => {
  try {
    const resume = await fs.readFile(SAMPLE_RESUME, 'utf8');
    res.json({ resume, jobDescription: SAMPLE_JOB_DESCRIPTION });
  } catch (error) {
    next(error);
  }
});

app.post('/api/analyze', upload.single('resume'), async (req, res, next) => {
  try {
    const jobDescription = String(req.body?.jobDescription || '').slice(0, 20000);
    let parsed;

    if (req.file) {
      parsed = await parseResume(req.file.buffer, req.file.originalname);
    } else if (req.body?.text && String(req.body.text).trim().length >= 80) {
      const text = String(req.body.text);
      if (text.length > 120000) {
        throw new ParseError('Pasted resume text is too long. Please keep it under 120,000 characters.');
      }
      parsed = {
        text,
        pages: null,
        extension: '.txt',
        fileSize: Buffer.byteLength(text, 'utf8'),
        fileName: String(req.body.fileName || 'pasted-resume.txt').slice(0, 180),
      };
    } else {
      const error = new Error('Upload a resume file or paste at least a few lines of resume text.');
      error.statusCode = 400;
      throw error;
    }

    const analysis = analyzeResume({
      ...parsed,
      jobDescription,
    });
    const report = await store.createReport(analysis);
    res.status(201).json({ report, shareUrl: `/report/${report.id}` });
  } catch (error) {
    next(error);
  }
});

app.get('/api/reports', async (req, res, next) => {
  try {
    res.json({ reports: await store.listReports() });
  } catch (error) {
    next(error);
  }
});

app.get('/api/reports/:id', async (req, res, next) => {
  try {
    const report = await store.getReport(req.params.id);
    if (!report) {
      return res.status(404).json({ error: 'Report not found.' });
    }
    res.json({ report });
  } catch (error) {
    next(error);
  }
});

app.patch('/api/reports/:id/review', async (req, res, next) => {
  try {
    const status = String(req.body?.status || '');
    const report = await store.updateReview(req.params.id, status);
    if (!report) return res.status(404).json({ error: 'Report not found.' });
    res.json({ review: report.review });
  } catch (error) {
    next(error);
  }
});

app.delete('/api/reports/:id', async (req, res, next) => {
  try {
    const deleted = await store.deleteReport(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Report not found.' });
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.get('/report/:id', (req, res) => {
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(req.params.id)) {
    return res.status(404).sendFile(path.join(PUBLIC_DIR, '404.html'));
  }
  res.sendFile(path.join(PUBLIC_DIR, 'report.html'));
});

app.get('/reports', (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'reports.html'));
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

app.use((req, res) => {
  res.status(404).sendFile(path.join(PUBLIC_DIR, '404.html'));
});

// Multer and body-parser errors need a friendlier shape than the default HTML page.
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof multer.MulterError) {
    const message =
      error.code === 'LIMIT_FILE_SIZE'
        ? 'That file is larger than 10 MB. Please upload a smaller file.'
        : 'Could not read the upload. Please try again.';
    return sendError(res, Object.assign(new Error(message), { statusCode: 413 }));
  }
  return sendError(res, error);
});

store
  .listReports()
  .then(() => {
    app.listen(PORT, () => {
      console.log('');
      console.log('  ResumeLens is running');
      console.log(`  → http://localhost:${PORT}`);
      console.log('');
    });
  })
  .catch((error) => {
    console.error('Failed to initialize the report store.', error);
    process.exit(1);
  });
