'use strict';

const { detectSkills, CATEGORY_ORDER } = require('../skills');
const {
  normalizeResumeText,
  prepareLines,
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
  truncate,
} = require('./text');
const {
  parseExperience,
  totalExperienceMonths,
  publicExperience,
} = require('./experience');
const { buildJobMatch, buildInterviewProbes } = require('./jobmatch');

function formatList(items, conjunction = 'and') {
  const values = items.filter(Boolean);
  if (values.length <= 1) return values[0] || '';
  if (values.length === 2) return `${values[0]} ${conjunction} ${values[1]}`;
  return `${values.slice(0, -1).join(', ')}, ${conjunction} ${values[values.length - 1]}`;
}

function articleFor(phrase) {
  const first = String(phrase || '').trim().split(/\s+/)[0] || '';
  if (!first) return 'a';
  if (/^(?:hour|honest|honor)/i.test(first)) return 'an';
  if (/^(?:uni|use|user|ux|eu|one)/i.test(first)) return 'a';
  if (/^(?:[A-Z]\.?)+$/.test(first)) {
    return /^[AEFHILMNORSX]$/i.test(first[0]) ? 'an' : 'a';
  }
  return /^[aeiou]/i.test(first) ? 'an' : 'a';
}

function formatDegree(item) {
  return truncate(
    `${item.degree}${item.institution ? `, ${item.institution}` : ''}${item.year ? ` (${item.year})` : ''}`,
    120
  );
}

function buildTopSkills(explicitSkills, detected, jobMatch) {
  const top = [];
  const seen = new Set();
  const add = (name, category) => {
    const key = String(name || '').toLowerCase();
    if (!key || seen.has(key)) return;
    if (category === 'Soft Skills' || category === 'Additional Skills') return;
    seen.add(key);
    top.push(name);
  };

  for (const item of explicitSkills) {
    if (item.known) add(item.name, item.category);
  }

  const ranked = [...detected.found.values()].sort(
    (a, b) => (b.count || 0) - (a.count || 0) || a.name.localeCompare(b.name)
  );
  for (const skill of ranked) add(skill.name, skill.category);

  if (top.length < 6) {
    for (const item of explicitSkills) {
      if (!item.known) {
        const key = item.name.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          top.push(item.name);
        }
      }
    }
    for (const skill of ranked) {
      if (skill.category === 'Soft Skills') add(skill.name, skill.category === 'Soft Skills' ? '' : skill.category);
    }
  }

  if (jobMatch) {
    for (const skill of jobMatch.matchedSkills) {
      const key = skill.toLowerCase();
      if (!seen.has(key) && top.length < 8) {
        seen.add(key);
        top.push(skill);
      }
    }
  }

  return top.slice(0, 8);
}

function buildSummary({ name, headline, totalMonths, experience, education, achievements, certifications, topSkills }) {
  const displayName = name || 'The candidate';
  const role = headline || 'professional';
  const sentences = [];
  const strengths = topSkills.slice(0, 3);

  if (totalMonths >= 12) {
    const years = Math.round((totalMonths / 12) * 10) / 10;
    sentences.push(
      `${displayName} is ${articleFor(role)} ${role} with approximately ${years} years of experience${
        strengths.length ? `, strongest in ${formatList(strengths)}` : ''
      }.`
    );
  } else if (totalMonths > 0) {
    sentences.push(
      `${displayName} is ${articleFor(role)} ${role} with early-career experience${
        strengths.length ? ` and strengths in ${formatList(strengths)}` : ''
      }.`
    );
  } else {
    sentences.push(
      `${displayName} is ${articleFor(role)} ${role}${strengths.length ? ` with strengths in ${formatList(strengths)}` : ''}.`
    );
  }

  if (achievements.length) {
    const quantified = achievements.filter((item) => item.quantified).length;
    const best = achievements[0].text.replace(/[.\s]+$/, '');
    sentences.push(
      `The resume surfaces ${achievements.length} standout achievement${achievements.length === 1 ? '' : 's'}${
        quantified ? ` (${quantified} quantified)` : ''
      }, including "${truncate(best, 150)}."`
    );
  } else if (experience.length) {
    sentences.push(`${experience.length} role${experience.length === 1 ? '' : 's'} appear in the work history.`);
  }

  if (education.length) {
    const edu = education[0];
    sentences.push(
      `Education includes ${articleFor(edu.degree)} ${edu.degree}${edu.institution ? ` from ${edu.institution}` : ''}${
        edu.year ? ` (${edu.year})` : ''
      }.`
    );
  }

  if (certifications.length && sentences.length < 3) {
    sentences.push(`Certifications include ${formatList(certifications.slice(0, 2).map((item) => item.name))}.`);
  }

  return sentences.join(' ');
}

function buildHighlights({ candidate, totalMonths, experience, education, topSkills, jobMatch }) {
  const highlights = [];
  const latest = experience[0];

  if (latest) {
    highlights.push({
      kind: 'role',
      label: 'Latest role',
      value: `${latest.title}${latest.company ? ` at ${latest.company}` : ''}`,
      detail: latest.dates,
    });
  } else if (candidate.headline) {
    highlights.push({ kind: 'role', label: 'Profile', value: candidate.headline, detail: '' });
  }

  const experienceValue = totalMonths >= 12
    ? `~${Math.round((totalMonths / 12) * 10) / 10} years`
    : totalMonths > 0
      ? `${totalMonths} month${totalMonths === 1 ? '' : 's'}`
      : 'Not detected';
  highlights.push({
    kind: 'experience',
    label: 'Experience',
    value: experienceValue,
    detail: experience.length ? `Across ${experience.length} role${experience.length === 1 ? '' : 's'}` : 'Add dated roles for a total',
  });

  if (topSkills.length) {
    highlights.push({
      kind: 'skills',
      label: 'Strongest in',
      value: topSkills.slice(0, 3).join(', '),
      detail: topSkills.length > 3 ? `+${topSkills.length - 3} more skills` : 'Core toolkit',
    });
  }

  if (education.length) {
    const edu = education[0];
    highlights.push({
      kind: 'education',
      label: 'Education',
      value: edu.degree,
      detail: [edu.institution, edu.year].filter(Boolean).join(' · '),
    });
  } else if (jobMatch) {
    highlights.push({
      kind: 'match',
      label: 'Job match',
      value: `${jobMatch.score}%`,
      detail: jobMatch.verdict,
    });
  }

  return highlights;
}

function buildSnapshot({ totalMonths, experience, topSkills, education, certifications, achievements, jobMatch }) {
  const snapshot = [];
  const latest = experience[0];

  if (latest) {
    snapshot.push({
      label: 'Latest role',
      value: `${latest.title}${latest.company ? ` at ${latest.company}` : ''}${latest.dates ? ` (${latest.dates})` : ''}`,
    });
  }

  if (totalMonths > 0) {
    const years = Math.round((totalMonths / 12) * 10) / 10;
    snapshot.push({
      label: 'Experience',
      value: `${years} year${years === 1 ? '' : 's'} across ${experience.length} role${experience.length === 1 ? '' : 's'}`,
    });
  }

  if (topSkills.length) {
    snapshot.push({ label: 'Core skills', value: topSkills.slice(0, 6).join(', ') });
  }

  if (education.length) {
    snapshot.push({ label: 'Education', value: formatDegree(education[0]) });
  }

  if (achievements.length) {
    const quantified = achievements.filter((item) => item.quantified).length;
    snapshot.push({
      label: 'Quantified impact',
      value: `${quantified} measurable${quantified === 1 ? ' result' : ' results'} detected`,
    });
  }

  if (certifications.length) {
    snapshot.push({ label: 'Certifications', value: certifications.slice(0, 3).map((item) => item.name).join(', ') });
  }

  if (jobMatch) {
    snapshot.push({
      label: 'Job alignment',
      value: `${jobMatch.score}% — ${jobMatch.verdict.toLowerCase()}`,
    });
  }

  return snapshot;
}

function analyzeResume({
  text,
  fileName = 'resume',
  pages = null,
  fileSize = null,
  extension = '',
  jobDescription = '',
}) {
  const normalized = normalizeResumeText(text);
  const lines = prepareLines(normalized);
  const sections = extractSections(lines);
  const headerLines = sections.header.length ? sections.header : lines.slice(0, 12);

  const nameInfo = extractName(headerLines, lines, fileName);
  const candidateName = nameInfo.name;
  const email = findEmail(normalized);
  const phone = findPhone(headerLines, lines);
  const location = findLocation(headerLines, lines);
  const links = extractLinks(normalized);
  const headerTitle = extractHeaderTitle(headerLines, candidateName);

  const experienceRaw = parseExperience(sections.experience, lines);
  const totalMonths = totalExperienceMonths(experienceRaw);
  const experience = publicExperience(experienceRaw);

  const education = extractEducation(sections.education, lines);
  const certifications = extractCertifications(sections.certifications, lines);
  const languages = extractLanguages(sections.languages);
  const achievements = extractAchievements(experienceRaw, sections.achievements);
  const explicitSkills = parseSkillsSection(sections.skills);
  const detected = detectSkills(normalized);

  const allSkills = new Map();
  for (const skill of detected.found.values()) {
    allSkills.set(skill.name.toLowerCase(), { name: skill.name, category: skill.category });
  }
  for (const item of explicitSkills) {
    const key = item.name.toLowerCase();
    if (!allSkills.has(key)) {
      allSkills.set(key, { name: item.name, category: item.category });
    }
  }

  const byCategory = {};
  for (const skill of allSkills.values()) {
    if (!byCategory[skill.category]) byCategory[skill.category] = [];
    byCategory[skill.category].push(skill.name);
  }
  const orderedSkills = {};
  for (const category of CATEGORY_ORDER) {
    if (byCategory[category] && byCategory[category].length) {
      orderedSkills[category] = [...new Set(byCategory[category])].sort((a, b) => a.localeCompare(b));
    }
  }

  const yearsExperience = totalMonths ? Math.round((totalMonths / 12) * 10) / 10 : 0;
  const headline = (experience[0] && experience[0].title) || headerTitle || '';

  const jobMatch = buildJobMatch(
    jobDescription,
    normalized,
    [...allSkills.values()].map((skill) => skill.name),
    yearsExperience
  );

  const topSkills = buildTopSkills(explicitSkills, detected, jobMatch);
  const candidate = {
    name: candidateName,
    headline,
    email,
    phone,
    location,
    links,
  };

  const summary = buildSummary({
    name: candidateName,
    headline,
    totalMonths,
    experience,
    education,
    achievements,
    certifications,
    topSkills,
  });

  const highlights = buildHighlights({
    candidate,
    totalMonths,
    experience,
    education,
    topSkills,
    jobMatch,
  });

  const snapshot = buildSnapshot({
    totalMonths,
    experience,
    topSkills,
    education,
    certifications,
    achievements,
    jobMatch,
  });

  const interviewProbes = buildInterviewProbes({
    jobMatch,
    experience,
    achievements,
    topSkills,
  });

  const highlightTerms = [...new Set([...detected.terms, ...topSkills])]
    .filter((term) => term && term.length >= 1 && term.length <= 45)
    .sort((a, b) => b.length - a.length)
    .slice(0, 100);

  const warnings = [];
  if (nameInfo.inferred) warnings.push('Candidate name was inferred from the file name.');
  if (!experience.length) warnings.push('Dated work experience was not detected; review the source resume.');
  if (!email && !phone) warnings.push('No email or phone number was detected.');

  const wordCount = normalized.split(/\s+/).filter(Boolean).length;
  const quantifiedCount = achievements.filter((item) => item.quantified).length;

  return {
    version: 1,
    candidate,
    summary,
    snapshot,
    highlights,
    stats: {
      wordCount,
      skillsCount: allSkills.size,
      rolesCount: experience.length,
      achievementsCount: achievements.length,
      quantifiedCount,
      monthsExperience: totalMonths,
      yearsExperience,
      matchScore: jobMatch ? jobMatch.score : null,
    },
    skills: {
      top: topSkills,
      categories: orderedSkills,
      total: allSkills.size,
    },
    experience,
    education,
    certifications,
    achievements,
    languages,
    jobMatch,
    interviewProbes,
    highlightTerms,
    meta: {
      fileName,
      fileType: extension ? extension.replace(/^\./, '').toUpperCase() : '',
      fileSize,
      pages,
      analyzedAt: new Date().toISOString(),
      wordCount,
      nameInferred: nameInfo.inferred,
      warnings,
    },
    rawText: normalized,
  };
}

module.exports = { analyzeResume, articleFor, formatList };
