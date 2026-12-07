# ResumeLens

ResumeLens turns a resume or CV into a structured, shareable **candidate brief** for employers, recruiters, and reviewers. Upload a PDF, DOCX, TXT, or MD file (or paste the text), optionally add a job description, and get a briefing page that pinpoints the signal in the resume.

Everything runs locally. No AI API key, account, or external service is required.

## What it does

- **Pinpoints important details** — contact information, headline, skills, dated roles, education, certifications, languages, awards, and quantified achievements.
- **Summarizes the resume** — a short narrative built from the detected role, experience, strongest skills, and standout results.
- **Builds an employer view** — a printable, shareable brief with a career timeline, evidence highlights, an at-a-glance snapshot, and suggested interview probes.
- **Optional job matching** — paste a job description to get a fit score, matched skills, possible gaps, and a years-of-experience check.
- **Reviewer workflow** — mark a brief as shortlisted, reviewed, or passed; status is saved and reflected in the saved-briefs dashboard.
- **Source transparency** — the original resume text is included with detected skills highlighted.

## Quick start

Requirements: **Node.js 18 or newer**.

```powershell
npm install
npm start
```

Open <http://localhost:3000>.

For development with automatic restarts:

```powershell
npm run dev
```

To use a different port:

```powershell
$env:PORT=4000; npm start
```

## Using the app

1. Open the analyzer on the home page.
2. Drop in a **PDF, DOCX, TXT, or MD** resume (up to 10 MB), or switch to **Paste text**.
3. Optionally paste the job description you are hiring against.
4. Select **Build candidate brief**.
5. Review the brief, copy its private link, print it to PDF, or record a reviewer decision.
6. Find previously analyzed candidates under **Saved briefs**.

## How it works

- Files are parsed in memory with `pdf-parse` (PDF) and `mammoth` (DOCX). Uploaded files are never written to disk.
- `lib/analyze` applies rule-based extraction and summarization: contact patterns, a curated skills taxonomy, date-range parsing, section detection, and achievement scoring.
- Only the finished analysis is saved, in `data/reports.json`, under a random ID. The public brief lives at `/report/:id`.
- The front end is vanilla HTML, CSS, and JavaScript with no CDN dependencies. A strict Content Security Policy is set by the server.

## Project layout

```
server.js               Express server, API routes, page routes
lib/parseFile.js        PDF/DOCX/TXT/MD parsing and friendly errors
lib/store.js            JSON persistence, review statuses, summaries
lib/skills.js           Skill taxonomy, aliases, and detection
lib/analyze/index.js    Analysis orchestration, summary, highlights, snapshot
lib/analyze/text.js     Normalization, sections, contact, education, certifications
lib/analyze/experience.js  Date ranges, roles, durations, total experience
lib/analyze/jobmatch.js Job-description scoring, gaps, interview probes
public/                 Landing page, candidate brief, dashboard, 404, styles
samples/                Sample resume and job description served by the app
test/                   Fixture generator and parser smoke tests
data/reports.json       Created at runtime; ignored by git
```

## API

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Health check |
| `GET` | `/api/sample` | Sample resume and job description |
| `POST` | `/api/analyze` | Multipart upload (`resume`) or JSON `{ text, jobDescription, fileName }` |
| `GET` | `/api/reports` | Dashboard summaries |
| `GET` | `/api/reports/:id` | Full report |
| `PATCH` | `/api/reports/:id/review` | Set review status: `pending`, `shortlisted`, `reviewed`, `rejected` |
| `DELETE` | `/api/reports/:id` | Delete a report |

## Notes and limitations

- Analysis is **rule-based** and intended to support human review, not replace it. Always verify important claims against the source resume.
- Scanned/image-only PDFs are rejected because there is no selectable text. Re-save them as text-based PDFs or DOCX files.
- Reports are stored locally on the machine running the server. Share links only with people you trust.
- The skills taxonomy covers common technology, data, design, product, marketing, finance, and operations skills. Less common tools may be missed.

## Testing

Generate real PDF and DOCX fixtures from the sample resume, then exercise the parser:

```powershell
npm run fixtures
npm run check
```

With the server running, the browser smoke test walks the full flow (sample load, analysis, report render, reviewer decision, dashboard search):

```powershell
npm start        # in one terminal
npm run smoke    # in another
```

The app also serves the sample through **Try a sample resume** on the home page.
