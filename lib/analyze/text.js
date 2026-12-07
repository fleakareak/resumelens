'use strict';

const { canonicalSkill } = require('../skills');

/* ------------------------------------------------------------------ */
/* Shared patterns                                                     */
/* ------------------------------------------------------------------ */

const TITLE_KEYWORDS = [
  'vice president', 'vp', 'ceo', 'cto', 'cfo', 'coo', 'chief', 'president',
  'head of', 'head', 'director', 'manager', 'supervisor', 'lead', 'principal',
  'staff', 'senior', 'sr', 'junior', 'jr', 'engineer', 'engineering',
  'developer', 'programmer', 'architect', 'scientist', 'researcher',
  'analyst', 'consultant', 'specialist', 'coordinator', 'administrator',
  'designer', 'strategist', 'planner', 'advisor', 'associate', 'assistant',
  'officer', 'executive', 'founder', 'owner', 'partner', 'intern', 'apprentice',
  'fellow', 'recruiter', 'accountant', 'attorney', 'lawyer', 'paralegal',
  'physician', 'nurse', 'pharmacist', 'therapist', 'counselor', 'teacher',
  'professor', 'tutor', 'writer', 'editor', 'artist', 'producer', 'photographer',
  'technician', 'technologist', 'representative', 'agent', 'buyer', 'chef',
  'electrician', 'mechanic', 'welder', 'operator', 'dispatcher', 'auditor',
  'bookkeeper', 'controller', 'treasurer', 'coordinator', 'instructor',
  'librarian', 'translator', 'interpreter', 'social worker', 'case manager',
  'product manager', 'project manager', 'program manager', 'scrum master',
  'registered nurse', 'physician assistant',
];

const TITLE_RE = new RegExp(`\\b(?:${TITLE_KEYWORDS.join('|')})\\b`, 'i');

const COMPANY_HINT_RE =
  /\b(?:inc|llc|l\.l\.c|ltd|limited|corp|corporation|company|co|group|holdings|partners|labs?|systems?|technologies|technology|solutions|software|studios?|agency|consulting|bank|capital|health|hospital|medical|media|university|college|institute|foundation|association|enterprises|industries|services|networks?|digital|ventures)\b/i;

const US_STATES = new Set(
  ('AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC PR VI GU AS MP').split(' ')
);
const CA_PROVINCES = new Set('AB BC MB NB NL NS NT NU ON PE QC SK YT'.split(' '));
const COUNTRY_NAMES = new Set([
  'usa', 'united states', 'united states of america', 'uk', 'united kingdom',
  'canada', 'australia', 'new zealand', 'ireland', 'india', 'philippines',
  'singapore', 'malaysia', 'japan', 'south korea', 'china', 'hong kong',
  'germany', 'france', 'spain', 'italy', 'netherlands', 'belgium', 'sweden',
  'norway', 'denmark', 'finland', 'switzerland', 'austria', 'poland',
  'portugal', 'brazil', 'mexico', 'argentina', 'chile', 'colombia', 'peru',
  'south africa', 'nigeria', 'kenya', 'egypt', 'israel', 'uae',
  'united arab emirates', 'saudi arabia', 'qatar', 'pakistan', 'bangladesh',
  'vietnam', 'thailand', 'indonesia', 'taiwan', 'ukraine', 'czech republic',
  'romania', 'greece', 'turkey',
]);

/* ------------------------------------------------------------------ */
/* Text normalization                                                  */
/* ------------------------------------------------------------------ */

function normalizeResumeText(raw) {
  return String(raw || '')
    .replace(/\r\n?/g, '\n')
    .replace(/\u0000/g, '')
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/[\u2018\u2019\u201a\u201b]/g, "'")
    .replace(/[\u201c\u201d\u201e]/g, '"')
    .replace(/[\u2013\u2014\u2015]/g, '-')
    .replace(/\t/g, ' ')
    .replace(/[ ]{2,}/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function prepareLines(text) {
  return text
    .split('\n')
    .map((line) =>
      line
        .trim()
        .replace(/^[\u2022\u25aa\u25e6\u2023\u00b7\u25cf\u25cb*]\s*/, '- ')
        .replace(/\s+/g, ' ')
        .trim()
    )
    .filter(Boolean);
}

function isBulletLine(line) {
  return /^[-\u2022\u25aa\u25e6\u2023\u00b7\u25cf\u25cb]\s+/.test(line || '');
}

function stripBullet(line) {
  return String(line || '').replace(/^[-\u2022\u25aa\u25e6\u2023\u00b7\u25cf\u25cb]\s*/, '').trim();
}

function cleanLine(line) {
  return String(line || '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s|,;:.\-]+|[\s|,;:.\-]+$/g, '')
    .trim();
}

function truncate(text, max) {
  const value = String(text || '').trim();
  if (value.length <= max) return value;
  return `${value.slice(0, max - 1).trimEnd()}\u2026`;
}

/* ------------------------------------------------------------------ */
/* Sections                                                            */
/* ------------------------------------------------------------------ */

const SECTION_ALIASES = {
  summary: [
    'summary', 'professional summary', 'profile', 'about', 'about me',
    'objective', 'career objective', 'executive summary', 'personal statement',
    'career profile', 'professional profile', 'overview', 'personal profile',
  ],
  experience: [
    'experience', 'work experience', 'professional experience', 'employment',
    'employment history', 'work history', 'career history', 'relevant experience',
    'professional background', 'internship experience', 'internships',
    'experience and achievements', 'career experience',
  ],
  education: [
    'education', 'academic background', 'academic qualifications',
    'education and training', 'qualifications', 'academic history',
    'education and certifications', 'academic credentials', 'education details',
  ],
  skills: [
    'skills', 'technical skills', 'core competencies', 'competencies',
    'expertise', 'areas of expertise', 'tools and technologies', 'technologies',
    'skill highlights', 'technical proficiencies', 'core skills',
    'skills and interests', 'technical expertise', 'key skills',
    'skills summary', 'proficiencies',
  ],
  projects: [
    'projects', 'selected projects', 'personal projects', 'academic projects',
    'key projects', 'portfolio', 'project experience', 'notable projects',
  ],
  certifications: [
    'certifications', 'certification', 'licenses', 'licenses and certifications',
    'certifications and licenses', 'professional certifications', 'certificates',
    'certifications and training', 'licenses and credentials', 'credentials',
    'professional development',
  ],
  achievements: [
    'achievements', 'awards', 'honors', 'honors and awards', 'awards and honors',
    'key achievements', 'accomplishments', 'awards and achievements',
    'honors and activities',
  ],
  languages: ['languages', 'language skills', 'spoken languages'],
  volunteer: [
    'volunteer experience', 'volunteering', 'community service',
    'volunteer work', 'volunteer activities',
  ],
  publications: [
    'publications', 'research', 'research experience', 'presentations',
    'papers', 'research and publications',
  ],
  interests: ['interests', 'hobbies', 'hobbies and interests'],
  references: ['references', 'referees'],
};

const SECTION_KEYS = [
  'header', 'summary', 'experience', 'education', 'skills', 'projects',
  'certifications', 'achievements', 'languages', 'volunteer', 'publications',
  'interests', 'references',
];

function normalizeHeading(line) {
  return String(line || '')
    .toUpperCase()
    .replace(/&/g, ' AND ')
    .replace(/[^A-Z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const HEADING_LOOKUP = new Map();
for (const [key, aliases] of Object.entries(SECTION_ALIASES)) {
  for (const alias of aliases) {
    HEADING_LOOKUP.set(normalizeHeading(alias), key);
  }
}
HEADING_LOOKUP.set('EXPERIENCE', 'experience');
HEADING_LOOKUP.set('EDUCATION', 'education');

function detectSectionHeading(line) {
  const raw = String(line || '').trim();
  if (!raw || raw.length > 60 || isBulletLine(raw)) return null;
  if (/@|https?:|www\./i.test(raw)) return null;
  if (raw.split(/\s+/).length > 8) return null;

  let cleaned = raw.replace(/:+\s*$/, '');
  cleaned = cleaned.replace(/\([^)]*\)/g, ' ');
  cleaned = cleaned.replace(/\s+(?:CONTINUED|CONT'D)$/i, '');
  const normalized = normalizeHeading(cleaned);
  if (!normalized) return null;

  if (HEADING_LOOKUP.has(normalized)) return HEADING_LOOKUP.get(normalized);

  // "Professional Experience - 2024" and similar decorated headings.
  const splitDecorated = normalized.replace(/\s+(?:\d{4}(?:\s+\d{4})?)$/, '').trim();
  if (HEADING_LOOKUP.has(splitDecorated)) return HEADING_LOOKUP.get(splitDecorated);
  return null;
}

function extractSections(lines) {
  const sections = {};
  for (const key of SECTION_KEYS) sections[key] = [];

  let current = 'header';
  for (const line of lines) {
    const heading = detectSectionHeading(line);
    if (heading) {
      current = heading;
      continue;
    }
    sections[current].push(line);
  }

  return sections;
}

/* ------------------------------------------------------------------ */
/* Candidate identity                                                  */
/* ------------------------------------------------------------------ */

const CREDENTIALS = new Set(['pmp', 'mba', 'cpa', 'cfa', 'phd', 'ph.d', 'md', 'rn', 'pe', 'csm', 'cspo', 'shrm', 'cpcu', 'cfp', 'cissp', 'ccna', 'itil']);

function looksLikeName(value) {
  const text = cleanLine(value);
  if (!text || text.length < 2 || text.length > 45) return false;
  if (!/^[A-Za-z][A-Za-z .'\u2019-]*$/.test(text)) return false;
  if (/\b(?:resume|curriculum|vitae|profile|contact|summary|experience|education|skills)\b/i.test(text)) return false;
  if (TITLE_RE.test(text)) return false;
  if (/\b(?:phone|email|address|linkedin|github)\b/i.test(text)) return false;
  if (/\.\s*$/.test(text)) return false;

  const words = text.split(/\s+/);
  if (words.length < 1 || words.length > 5) return false;
  if (words.every((word) => word.length === 1)) return false;
  if (!words.every((word) => /^[A-Z][A-Za-z'\u2019.-]*$/.test(word))) return false;
  return true;
}

function titleCaseWords(value) {
  return value
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function displayNameCase(value) {
  const name = String(value || '').trim();
  if (!name || name !== name.toUpperCase() || !/[A-Z]/.test(name)) return name;
  return name
    .toLowerCase()
    .replace(/(^|[\s'-])([a-z])/g, (match, separator, letter) => separator + letter.toUpperCase())
    .replace(/\bMc([a-z])/g, (match, letter) => `Mc${letter.toUpperCase()}`);
}

function nameFromFileName(fileName) {
  if (!fileName) return { name: '', inferred: false };
  const base = fileName
    .replace(/\.[^.]+$/, '')
    .replace(/[_+]+/g, ' ')
    .replace(/\b(?:resume|cv|curriculum vitae|final|latest|new|updated|draft|v?\d{1,2})\b/gi, ' ')
    .replace(/[-.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!base || base.length < 2) return { name: '', inferred: false };
  return { name: titleCaseWords(base).slice(0, 60), inferred: true };
}

function extractName(headerLines, allLines, fileName) {
  const source = headerLines.length ? headerLines.slice(0, 9) : allLines.slice(0, 9);
  let best = null;

  source.forEach((line, index) => {
    let text = cleanLine(line).replace(/^name\s*[:\-]\s*/i, '');
    if (!text) return;

    if (text.includes(',')) {
      const parts = text.split(',').map((part) => part.trim());
      const suffix = (parts[1] || '').toLowerCase().replace(/\./g, '');
      if (parts.length === 2 && (CREDENTIALS.has(suffix) || /^(ph\.?d|md|mba|cpa|cfa|pmp|rn)$/i.test(parts[1]))) {
        text = parts[0];
      } else if (/^[A-Z]{2}$/.test(parts[1] || '')) {
        return; // City, ST
      } else {
        text = parts[0];
      }
    }

    if (!looksLikeName(text)) return;
    let score = 100 - index * 8;
    const words = text.split(/\s+/);
    if (words.length === 2) score += 6;
    if (words.length === 3) score += 2;
    if (text === text.toUpperCase()) score -= 4;
    if (index === 0) score += 5;
    if (!best || score > best.score) best = { name: cleanLine(text), score, index };
  });

  if (best) return { name: displayNameCase(best.name), inferred: false };

  const fallback = nameFromFileName(fileName);
  return { name: displayNameCase(fallback.name) || 'Candidate', inferred: fallback.inferred };
}

function extractHeaderTitle(headerLines, name) {
  for (const line of headerLines.slice(0, 12)) {
    const text = cleanLine(line);
    if (!text || text.length > 90) continue;
    if (name && text.toLowerCase() === name.toLowerCase()) continue;
    if (/@|https?:|www\.|\d{3}[.-]\d{3}/i.test(text)) continue;
    if (TITLE_RE.test(text)) {
      return truncate(cleanLine(text.split(/\s*[|•·]\s*/)[0]), 80);
    }
  }
  return '';
}

/* ------------------------------------------------------------------ */
/* Contact details                                                     */
/* ------------------------------------------------------------------ */

function findEmail(text) {
  const matches = String(text || '').match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g);
  if (!matches) return '';
  const filtered = matches
    .map((value) => value.replace(/[.,;:)]+$/, ''))
    .filter((value) => !/\.(?:png|jpg|jpeg|gif|webp)$/i.test(value));
  return filtered[0] || '';
}

function scorePhone(value) {
  const digits = value.replace(/\D/g, '');
  return digits.length;
}

function cleanPhone(value) {
  return String(value || '')
    .replace(/^(?:phone|mobile|cell|tel|telephone|contact)\s*[:\-]\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function findPhone(headerLines, allLines) {
  const candidates = [];
  const lineSets = [
    { lines: headerLines.slice(0, 20), priority: 2 },
    { lines: allLines.slice(0, 40), priority: 1 },
  ];

  for (const { lines, priority } of lineSets) {
    for (const line of lines) {
      const hint = /\b(?:phone|mobile|cell|tel|telephone)\b/i.test(line);
      const matches = String(line).match(/\+?\(?\d[\d\s().-]{7,18}\d/g) || [];
      for (const raw of matches) {
        if (/(?:19|20)\d{2}\s*-\s*(?:19|20)\d{2}/.test(raw)) continue;
        const digits = scorePhone(raw);
        if (digits < 10 || digits > 15) continue;
        candidates.push({
          value: cleanPhone(raw),
          priority: priority + (hint ? 2 : 0),
          lengthPenalty: Math.abs(digits - 11),
        });
      }
    }
  }

  candidates.sort((a, b) => b.priority - a.priority || a.lengthPenalty - b.lengthPenalty);
  return candidates[0] ? truncate(candidates[0].value, 40) : '';
}

function isKnownPlace(place) {
  const value = place.trim().toLowerCase();
  if (!value) return false;
  if (US_STATES.has(value.toUpperCase()) || CA_PROVINCES.has(value.toUpperCase())) return true;
  return COUNTRY_NAMES.has(value) || [...COUNTRY_NAMES].some((country) => value.endsWith(` ${country}`));
}

function findLocation(headerLines, allLines) {
  const groups = [headerLines.slice(0, 20), allLines.slice(0, 25)];
  for (const lines of groups) {
    for (const line of lines) {
      if (/\b(?:university|college|institute|school|academy)\b/i.test(line)) continue;

      const labeled = line.match(/\b(?:location|address|based in)\s*[:\-]\s*(.{2,80})$/i);
      if (labeled) {
        const value = cleanLine(labeled[1]);
        if (value) return truncate(value, 80);
      }

      const cityState = line.match(
        /\b([A-Z][A-Za-z.'\u2019-]+(?:\s+[A-Z][A-Za-z.'\u2019-]+){0,2}),\s*([A-Z]{2}|[A-Za-z]+(?:\s+[A-Za-z]+)?)(?=\s+\d{4,6}|\s*[|,;]|\s*$)/
      );
      if (cityState && isKnownPlace(cityState[2]) && cityState[1].length <= 40) {
        const value = cleanLine(`${cityState[1]}, ${cityState[2]}`);
        if (!/^(?:name|resume|curriculum)$/i.test(value)) return truncate(value, 80);
      }

      if (/^\s*remote\s*$/i.test(line)) return 'Remote';
    }
  }
  return '';
}

function extractLinks(text) {
  const found = [];
  const seen = new Set();
  const urlRe = /(?:https?:\/\/|www\.)[^\s<>"']+|(?:linkedin\.com|github\.com|gitlab\.com|behance\.net|dribbble\.com|medium\.com)\/[^\s<>"']+/gi;
  const matches = String(text || '').match(urlRe) || [];

  for (let raw of matches) {
    raw = raw.replace(/[.,;:)\]}>]+$/, '').trim();
    if (!raw || raw.length > 200) continue;
    let href = raw;
    if (!/^https?:\/\//i.test(href)) href = `https://${href.replace(/^\/+/, '')}`;
    let url;
    try {
      url = new URL(href);
    } catch {
      continue;
    }
    if (!['http:', 'https:'].includes(url.protocol)) continue;
    const normalized = url.href.replace(/\/$/, '').toLowerCase();
    if (seen.has(normalized)) continue;
    seen.add(normalized);

    const host = url.hostname.replace(/^www\./i, '');
    let label = 'Website';
    if (/linkedin\.com$/i.test(host)) label = 'LinkedIn';
    else if (/github\.com$/i.test(host)) label = 'GitHub';
    else if (/gitlab\.com$/i.test(host)) label = 'GitLab';
    else if (/behance\.net$/i.test(host)) label = 'Behance';
    else if (/dribbble\.com$/i.test(host)) label = 'Dribbble';
    else if (/medium\.com$/i.test(host)) label = 'Medium';
    else label = host || 'Website';

    const display = `${host}${url.pathname}`.replace(/\/$/, '').replace(/^www\./i, '');
    found.push({ label, url: url.href, display: truncate(display, 70) });
    if (found.length >= 5) break;
  }
  return found;
}

/* ------------------------------------------------------------------ */
/* Education                                                           */
/* ------------------------------------------------------------------ */

const DEGREE_RE =
  /\b(?:ph\.?\s?d\.?|doctor(?:ate|al)?|mba|master(?:'s|s)?|m\.?s\.?|m\.?sc\.?|m\.?a\.?|m\.?eng\.?|bachelor(?:'s|s)?|b\.?s\.?|b\.?a\.?|b\.?eng\.?|b\.?tech|associate(?:'s|s)?|diploma|high school diploma|ged)\b/i;

const INSTITUTION_RE = /\b(university|college|institute|school|academy|polytechnic|conservatory)\b/i;

function extractEducation(sectionLines, allLines) {
  const source = sectionLines.length ? sectionLines : allLines;
  const results = [];
  const seen = new Set();

  source.forEach((line, index) => {
    if (!DEGREE_RE.test(line) || line.length > 180) return;
    const cleaned = stripBullet(line);
    if (!cleaned) return;

    const segments = cleaned.split(/\s*[|•·]\s*/).map(cleanLine).filter(Boolean);
    let degreeSegment = segments.find((segment) => DEGREE_RE.test(segment)) || cleaned;
    let institution = '';

    for (const segment of segments) {
      if (segment !== degreeSegment && INSTITUTION_RE.test(segment)) {
        institution = segment;
        break;
      }
    }

    if (!institution) {
      const nearby = [source[index - 2], source[index - 1], source[index + 1], source[index + 2]]
        .filter(Boolean)
        .map(stripBullet)
        .filter((near) => INSTITUTION_RE.test(near) && near.length <= 140);
      if (nearby.length) institution = nearby[0];
    }

    // A degree line often also carries the school after a comma.
    if (!institution && /,\s*[A-Z]/.test(degreeSegment)) {
      const commaParts = degreeSegment.split(',').map((part) => part.trim());
      const schoolPart = commaParts.find((part) => INSTITUTION_RE.test(part));
      if (schoolPart) {
        institution = schoolPart;
        degreeSegment = degreeSegment.replace(new RegExp(`,?\\s*${schoolPart.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`), '').trim();
      }
    }

    degreeSegment = truncate(degreeSegment.replace(/^[,\-:;.\s]+|[,\-:;.\s]+$/g, ''), 130);
    if (!degreeSegment || seen.has(degreeSegment.toLowerCase())) return;
    seen.add(degreeSegment.toLowerCase());

    const nearbyText = [source[index - 1], source[index - 2], source[index + 1]]
      .filter(Boolean)
      .map(stripBullet)
      .join(' ');
    const combined = `${cleaned} ${institution} ${nearbyText}`;
    const years = [...combined.matchAll(/\b((?:19|20)\d{2})\b/g)].map((match) => Number(match[1]));
    const year = years.filter((value) => value <= new Date().getFullYear() + 2).pop() || null;
    const gpaMatch = combined.match(/\b(?:gpa|grade)\s*[:\-]?\s*([\d.]+(?:\s*\/\s*[\d.]+)?)/i);
    const fieldMatch = degreeSegment.match(/\bin\s+([A-Za-z&/' ]{2,60}?)(?:\s*[,|]|\s+at\s+|$)/i);

    results.push({
      degree: degreeSegment,
      institution: truncate(institution.replace(/,?\s*(?:19|20)\d{2}\s*$/, '').trim(), 120),
      year,
      field: fieldMatch ? cleanLine(fieldMatch[1]) : '',
      gpa: gpaMatch ? gpaMatch[1].trim() : '',
    });
  });

  results.sort((a, b) => (b.year || 0) - (a.year || 0));
  return results.slice(0, 4);
}

/* ------------------------------------------------------------------ */
/* Certifications & languages                                          */
/* ------------------------------------------------------------------ */

const CERT_RE =
  /\b(?:certified|certification|certificate|licen[cs]ed|licen[cs]e|licensure|pmp|cpa|cfa|cfp|scrum master|six sigma|comptia|cisco certified|aws certified|azure certified|google cloud certified|ccna|itil|shrm|cissp|series\s+[679])\b/i;

function extractCertifications(sectionLines, allLines) {
  const values = [];
  const seen = new Set();

  function add(value) {
    let text = stripBullet(value)
      .replace(/^[A-Za-z ]{2,30}:\s*/, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!text || text.length < 3 || text.length > 150) return;
    if (/^(?:certifications?|licenses?|certificates?)$/i.test(text)) return;
    if (!CERT_RE.test(text) && sectionLines.length === 0) return;
    const key = text.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    values.push({ name: truncate(text, 130) });
  }

  for (const line of sectionLines) {
    if (line.length > 160 && /[,;]/.test(line)) {
      for (const part of line.split(/\s*[,;]\s*/)) add(part);
    } else {
      add(line);
    }
  }

  for (const line of allLines) {
    if (line.length > 160) continue;
    if (!CERT_RE.test(line)) continue;
    if (/\b(?:responsible|experience in|knowledge of)\b/i.test(line)) continue;
    add(line);
  }

  return values.slice(0, 8);
}

function extractLanguages(sectionLines) {
  const languages = [];
  const seen = new Set();
  for (const line of sectionLines) {
    for (const part of line.split(/\s*[,;|•·]\s*/)) {
      const value = cleanLine(stripBullet(part));
      if (!value || value.length < 2 || value.length > 60) continue;
      if (/\b(?:languages?|fluent|native|bilingual)\b.*:/i.test(value)) continue;
      const key = value.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      languages.push(value);
    }
  }
  return languages.slice(0, 8);
}

/* ------------------------------------------------------------------ */
/* Skills from the resume's own skills section                         */
/* ------------------------------------------------------------------ */

const SKILL_JUNK_RE =
  /^(?:references?|available upon request|see resume|various|etc\.?|n\/a|none|other|and|with|using|tools|technologies|skills)$/i;

function parseSkillsSection(sectionLines) {
  const items = [];
  const seen = new Set();

  for (const line of sectionLines) {
    let value = stripBullet(line);
    if (!value || value.length > 220) continue;
    const colon = value.indexOf(':');
    if (colon > 0 && colon < 40) value = value.slice(colon + 1);

    const parts = value
      .split(/\s*[,;|•·]\s*|\s+and\s+/i)
      .map((part) =>
        cleanLine(part)
          .replace(/\s*\([^)]*(?:years?|yrs?|advanced|expert|beginner|intermediate|basic|fluent|proficient)[^)]*\)\s*/gi, ' ')
          .replace(/[.]$/, '')
          .trim()
      )
      .filter(Boolean);

    for (let label of parts) {
      if (label.length < 2 || label.length > 45) continue;
      if (SKILL_JUNK_RE.test(label)) continue;
      if (label.split(/\s+/).length > 6) continue;
      if (/@|https?:|www\./i.test(label)) continue;
      if (/\b(?:responsible|managed|developed|worked|helped|created)\b/i.test(label) && label.split(/\s+/).length > 3) continue;

      const canonical = canonicalSkill(label);
      const key = (canonical ? canonical.name : label).toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({
        label: truncate(label, 45),
        name: canonical ? canonical.name : truncate(label, 45),
        category: canonical ? canonical.category : 'Additional Skills',
        known: Boolean(canonical),
      });
      if (items.length >= 60) return items;
    }
  }

  return items;
}

/* ------------------------------------------------------------------ */
/* Career highlights                                                   */
/* ------------------------------------------------------------------ */

const IMPACT_RE =
  /\b(?:led|launched|increased|reduced|improved|built|delivered|managed|grew|saved|drove|designed|implemented|negotiated|automated|scaled|mentored|owned|achieved|generated|cut|accelerated|streamlined|secured|won|created|developed|optimized|boosted|exceeded|spearheaded|transformed|established|expanded|partnered|resolved)\b/i;

function scoreAchievement(text) {
  const metrics =
    String(text).match(
      /\d+(?:\.\d+)?\s?%|\$\s?\d[\d,.]*\s?(?:k|m|b|million|billion)?|\b\d[\d,.]*\s*(?:users|customers|clients|projects|people|employees|hours|days|weeks|months|years|million|billion|k|m|x|accounts|leads|deals|stores|markets|countries|students|patients)\b/gi
    ) || [];
  let score = 0;
  if (metrics.length) score += 3 + Math.min(2, metrics.length - 1);
  if (IMPACT_RE.test(text)) score += 2;
  if (text.length >= 40) score += 1;
  if (/\b(?:by|from|to)\b/i.test(text) && /\d/.test(text)) score += 1;
  return { score, quantified: metrics.length > 0, metrics };
}

function extractAchievements(experience, achievementLines) {
  const candidates = [];
  const results = [];
  const seen = new Set();

  for (const role of experience) {
    for (const bullet of role.bullets) candidates.push(bullet);
  }
  for (const line of achievementLines) candidates.push(stripBullet(line));

  for (const text of candidates) {
    const cleaned = cleanLine(text).replace(/^[-:;.\s]+/, '');
    if (cleaned.length < 24 || cleaned.length > 320) continue;
    if (/@|https?:|www\.|(?:19|20)\d{2}\s*-\s*(?:19|20)\d{2}/i.test(cleaned)) continue;
    if (/^(?:skills?|education|experience)\b/i.test(cleaned)) continue;

    const { score, quantified } = scoreAchievement(cleaned);
    if (score < 2) continue;

    const key = cleaned.toLowerCase().replace(/\W+/g, ' ').trim();
    if (seen.has(key)) continue;
    seen.add(key);
    results.push({ text: truncate(cleaned, 260), quantified, score });
  }

  results.sort((a, b) => b.score - a.score);
  return results.slice(0, 6).map(({ text, quantified }) => ({ text, quantified }));
}

module.exports = {
  TITLE_RE,
  TITLE_KEYWORDS,
  COMPANY_HINT_RE,
  normalizeResumeText,
  prepareLines,
  isBulletLine,
  stripBullet,
  cleanLine,
  truncate,
  extractSections,
  extractName,
  extractHeaderTitle,
  findEmail,
  findPhone,
  findLocation,
  extractLinks,
  extractEducation,
  extractCertifications,
  extractLanguages,
  parseSkillsSection,
  extractAchievements,
  scoreAchievement,
  DEGREE_RE,
  INSTITUTION_RE,
  IMPACT_RE,
  isKnownPlace,
};
