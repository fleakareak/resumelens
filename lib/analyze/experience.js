'use strict';

const {
  TITLE_RE,
  COMPANY_HINT_RE,
  DEGREE_RE,
  isBulletLine,
  stripBullet,
  cleanLine,
  truncate,
  scoreAchievement,
} = require('./text');

/* ------------------------------------------------------------------ */
/* Date parsing                                                        */
/* ------------------------------------------------------------------ */

const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_LOOKUP = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9,
  september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
};

const MONTH_SRC =
  '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const POINT_SRC = `(?:${MONTH_SRC}\\.?\\s*,?\\s*(?:19|20)\\d{2}|(?:0?[1-9]|1[0-2])\\/(?:19|20)\\d{2}|(?:19|20)\\d{2})`;
const RANGE_RE = new RegExp(
  `(${POINT_SRC})\\s*(?:-|to|until|through)\\s*(${POINT_SRC}|present|current|now|today|ongoing)`,
  'i'
);

function parseDatePoint(input) {
  const value = String(input || '').trim().toLowerCase();
  if (!value) return null;
  if (/^(?:present|current|now|today|ongoing)$/.test(value)) {
    return { current: true, year: null, month: null, yearOnly: false };
  }

  let match = value.match(/^([a-z]+)\.?\s*,?\s*((?:19|20)\d{2})$/);
  if (match) {
    const month = MONTH_LOOKUP[match[1].slice(0, 3)] || MONTH_LOOKUP[match[1]];
    if (month) return { current: false, year: Number(match[2]), month, yearOnly: false };
  }

  match = value.match(/^(\d{1,2})\/((?:19|20)\d{2})$/);
  if (match) {
    const month = Number(match[1]);
    if (month >= 1 && month <= 12) {
      return { current: false, year: Number(match[2]), month, yearOnly: false };
    }
  }

  match = value.match(/^((?:19|20)\d{2})$/);
  if (match) {
    return { current: false, year: Number(match[1]), month: 1, yearOnly: true };
  }
  return null;
}

function findDateRange(line) {
  const match = String(line || '').match(RANGE_RE);
  if (!match) return null;
  const start = parseDatePoint(match[1]);
  const end = parseDatePoint(match[2]);
  if (!start || !end) return null;
  if (!start.current && !end.current && end.year < start.year) return null;
  return { start, end, raw: match[0], index: match.index };
}

function toMonthIndex(point, isEnd) {
  if (point.current) {
    const now = new Date();
    return now.getFullYear() * 12 + now.getMonth();
  }
  const month = point.yearOnly ? (isEnd ? 12 : 1) : point.month || 1;
  return point.year * 12 + (month - 1);
}

function formatPoint(point) {
  if (point.current) return 'Present';
  if (point.yearOnly) return String(point.year);
  return `${MONTH_ABBR[(point.month || 1) - 1]} ${point.year}`;
}

function formatDuration(months) {
  if (!months || months < 1) return '';
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const parts = [];
  if (years) parts.push(`${years} yr${years === 1 ? '' : 's'}`);
  if (rest) parts.push(`${rest} mo${rest === 1 ? '' : 's'}`);
  return parts.join(' ') || '1 mo';
}

/* ------------------------------------------------------------------ */
/* Role heading parsing                                                */
/* ------------------------------------------------------------------ */

function cleanRoleTitle(value) {
  const text = cleanLine(value)
    .replace(/^(?:role|title|position)\s*[:\-]\s*/i, '')
    .replace(/^(?:dates?|period|duration)\s*[:\-]\s*/i, '')
    .replace(/\s{2,}/g, ' ');
  return truncate(text, 90);
}

function cleanCompany(value) {
  let text = cleanLine(value)
    .replace(/\((?:[^)]*(?:remote|hybrid|on-?site)[^)]*)\)/gi, '')
    .replace(/\b(?:remote|hybrid|on-?site)\b/gi, '')
    .replace(/\s+-\s+.*$/, '');
  text = cleanLine(text);
  if (!text) return '';

  const commaParts = text.split(',').map((part) => part.trim()).filter(Boolean);
  if (commaParts.length > 1) {
    if (/^(?:inc|llc|l\.l\.c|ltd|corp|corporation|plc|gmbh|co|company)\.?$/i.test(commaParts[1])) {
      text = `${commaParts[0]}, ${commaParts[1]}`;
    } else {
      text = commaParts[0];
    }
  }
  return truncate(cleanLine(text), 80);
}

function splitHeaderSegments(parts) {
  const segments = [];
  for (const part of parts) {
    const text = cleanLine(part)
      .replace(/^(?:role|title|position)\s*[:\-]\s*/i, '')
      .replace(/^(?:dates?|period|duration)\s*[:\-]\s*/i, '');
    if (!text) continue;
    const pieces = text.split(/\s*[|•·]\s*|\s+@\s+|\s+at\s+|\s+-\s+/i);
    for (const piece of pieces) {
      const cleaned = cleanLine(piece.replace(/^[()]+|[()]+$/g, '')).replace(/\s+\([^)]*\)\s*$/, '');
      if (cleaned && cleaned.length <= 100) segments.push(cleaned);
    }
  }
  return [...new Set(segments)];
}

function parseRoleHeading(parts) {
  const segments = splitHeaderSegments(parts);
  if (!segments.length) return { title: '', company: '' };

  let title = segments.find((segment) => TITLE_RE.test(segment) && segment.length <= 90);
  let company = '';

  if (title) {
    const rest = segments.filter((segment) => segment !== title);
    company = rest.find((segment) => COMPANY_HINT_RE.test(segment)) || rest[0] || '';
  } else {
    const companyFirst = segments.find((segment) => COMPANY_HINT_RE.test(segment));
    if (companyFirst && segments.length > 1) {
      company = companyFirst;
      title = segments.find((segment) => segment !== company) || segments[0];
    } else {
      title = segments[0];
      company = segments[1] || '';
    }
  }

  title = cleanRoleTitle(title);
  company = cleanCompany(company);
  if (title && company && title.toLowerCase() === company.toLowerCase()) company = '';
  return { title, company };
}

/* ------------------------------------------------------------------ */
/* Entry extraction                                                    */
/* ------------------------------------------------------------------ */

function residualHeader(line, range) {
  const before = line.slice(0, range.index);
  const after = line.slice(range.index + range.raw.length);
  return cleanLine(
    `${before} ${after}`
      .replace(/[()[\]]/g, ' ')
      .replace(/\b(?:dates?|period|duration)\s*[:\-]?/gi, ' ')
      .replace(/\s+/g, ' ')
  );
}

function collectBullets(source, startIndex, endIndex) {
  const bullets = [];
  for (let index = startIndex + 1; index < endIndex; index += 1) {
    const raw = source[index];
    if (!raw) continue;
    if (findDateRange(raw)) continue;

    const isBullet = isBulletLine(raw);
    const isLong = raw.length >= 55;
    const isImpact = scoreAchievement(raw).quantified;

    if (!isBullet && !isLong && !isImpact) continue;

    const cleaned = stripBullet(raw).replace(/\s+/g, ' ').trim();
    if (cleaned.length < 12) continue;
    if (DEGREE_RE.test(cleaned) && cleaned.length < 100) continue;
    if (TITLE_RE.test(cleaned) && cleaned.length < 72 && !/\d/.test(cleaned)) {
      // Likely the role heading for the next entry.
      continue;
    }

    bullets.push(truncate(cleaned, 300));
    if (bullets.length >= 7) break;
  }
  return bullets;
}

function parseExperience(sectionLines, allLines) {
  const source = sectionLines.length >= 2 ? sectionLines : allLines;
  const onlyTitled = sectionLines.length < 2;

  const dateLines = [];
  source.forEach((line, index) => {
    if (isBulletLine(line)) return;
    if (line.length > 220) return;
    const range = findDateRange(line);
    if (!range) return;
    dateLines.push({ index, line, range });
  });

  const entries = [];
  const seen = new Set();

  dateLines.forEach((dateLine, order) => {
    const nextIndex = order + 1 < dateLines.length ? dateLines[order + 1].index : source.length;
    if (nextIndex <= dateLine.index) return;

    const parts = [];
    const residual = residualHeader(dateLine.line, dateLine.range);
    if (residual) parts.push(residual);

    let previousIndex = dateLine.index - 1;
    let added = 0;
    while (previousIndex >= 0 && added < 2) {
      const previous = source[previousIndex];
      if (!previous) break;
      if (findDateRange(previous) || isBulletLine(previous)) break;
      if (previous.length > 90) break;
      if (scoreAchievement(previous).quantified) break;
      if (DEGREE_RE.test(previous) && !TITLE_RE.test(previous)) break;
      parts.unshift(previous);
      added += 1;
      previousIndex -= 1;
    }

    const { title, company } = parseRoleHeading(parts);
    if (!title) return;
    if (onlyTitled && !TITLE_RE.test(title)) return;
    if (title.length < 3) return;

    const startMonth = toMonthIndex(dateLine.range.start, false);
    const endMonth = toMonthIndex(dateLine.range.end, true);
    const durationMonths = Math.max(1, endMonth - startMonth + 1);
    if (durationMonths > 600) return;

    const dates = `${formatPoint(dateLine.range.start)} \u2013 ${formatPoint(dateLine.range.end)}`;
    const key = `${title}|${company}|${dates}`.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);

    entries.push({
      title,
      company,
      dates,
      durationMonths,
      duration: formatDuration(durationMonths),
      bullets: collectBullets(source, dateLine.index, nextIndex),
      _startMonth: startMonth,
      _endMonth: endMonth,
    });
  });

  entries.sort((a, b) => b._endMonth - a._endMonth || b._startMonth - a._startMonth);
  return entries.slice(0, 8);
}

function totalExperienceMonths(entries) {
  if (!entries.length) return 0;
  const intervals = entries
    .map((entry) => [entry._startMonth, entry._endMonth])
    .filter(([start, end]) => Number.isFinite(start) && Number.isFinite(end) && end >= start)
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (!intervals.length) return 0;

  let total = 0;
  let [rangeStart, rangeEnd] = intervals[0];

  for (let index = 1; index < intervals.length; index += 1) {
    const [start, end] = intervals[index];
    if (start <= rangeEnd + 1) {
      rangeEnd = Math.max(rangeEnd, end);
    } else {
      total += rangeEnd - rangeStart + 1;
      rangeStart = start;
      rangeEnd = end;
    }
  }
  total += rangeEnd - rangeStart + 1;
  return total;
}

function publicExperience(entries) {
  return entries.map(({ _startMonth, _endMonth, ...entry }) => entry);
}

module.exports = {
  parseExperience,
  totalExperienceMonths,
  publicExperience,
  formatDuration,
  formatPoint,
  parseDatePoint,
  findDateRange,
};
