'use strict';

const { detectSkills, escapeRegExp } = require('../skills');

const STOPWORDS = new Set(
  `a about above across after again against all also am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers herself him himself his how i if in into is it its itself just me more most my myself no nor not now of off on once only or other our ours ourselves out over own same she should so some such than that the their theirs them themselves then there these they this those through to too under until up very was we were what when where which while who whom why will with would you your yours yourself yourselves
  able ability across add additional advantages applicant applicants apply benefits bonus candidate candidates company culture desired duties etc excellent experience familiar familiarity following full help hiring hire ideal ideally including job join knowledge know looking must need needed nice offer opportunity position preferred plus proven qualifications qualities require required requires requirements responsibilities role seeking skills strong successful team teams time tools understanding us using want well work working years year
  expert expertise proficient proficiency advanced skilled experienced hands hands-on familiarity comfortable passionate track track-record demonstrated deep solid detail detail-oriented oriented record literacy fluency exposure background
  accelerate align architect build champion collaborate communicate contribute craft create define deliver demonstrate develop drive empower enable ensure establish evaluate execute facilitate focus foster guide help identify implement improve influence innovate lead leverage manage mentor monitor optimize own partner plan prioritize provide report review scale shape ship solve support translate write
  end ship closely high low cross functional side fast paced remote hybrid onsite location salary compensation benefits equal employer veteran disability background check authorized visa sponsorship diversity inclusive eeo
  manager managers engineer engineers colleague colleagues stakeholder stakeholders partner partners teammate teammates people person individual successful ideal candidate applicant
  minimum maximum bachelor bachelors master masters degree equivalent field fields related preferred required plus
  day days week weeks month months year years time full part
  world class best top leading global national
  things thing something anything everything
  new next first last
  make makes making made take takes taking give gives giving get gets getting use uses used using
  well also just very really highly deeply strong solid excellent great good ability
  environment environments workplace workplaces industry industries business businesses
  data-driven detail-oriented self-starter proactive passionate mission vision values
  responsibilities overview description summary about us`.split(/\s+/).filter(Boolean)
);

function tokenize(text) {
  const tokens = String(text || '')
    .toLowerCase()
    .match(/[a-z][a-z+#.]{2,}/g) || [];
  return tokens
    .map((token) => token.replace(/^\.+|\.+$/g, ''))
    .filter((token) => token.length >= 3 && token.length <= 28 && !STOPWORDS.has(token) && !/^\d+$/.test(token));
}

function extractTopKeywords(text, limit = 22) {
  const counts = new Map();
  const firstSeen = new Map();
  tokenize(text).forEach((token, index) => {
    counts.set(token, (counts.get(token) || 0) + 1);
    if (!firstSeen.has(token)) firstSeen.set(token, index);
  });

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || (firstSeen.get(a[0]) || 0) - (firstSeen.get(b[0]) || 0))
    .slice(0, limit)
    .map(([token]) => token);
}

function containsToken(haystack, token) {
  return new RegExp(`(?<![a-z0-9])${escapeRegExp(token)}(?![a-z0-9])`, 'i').test(haystack);
}

function buildJobMatch(jobDescription, resumeText, resumeSkillNames, yearsExperience) {
  const jd = String(jobDescription || '').trim();
  if (jd.length < 20) return null;

  const jdSkillsResult = detectSkills(jd);
  const jdSkills = [...jdSkillsResult.found.keys()];
  const resumeSkillsLower = new Set([...resumeSkillNames].map((skill) => skill.toLowerCase()));
  const resumeLower = String(resumeText || '').toLowerCase();

  const matchedSkills = jdSkills.filter((skill) => resumeSkillsLower.has(skill.toLowerCase()));
  const missingSkills = jdSkills.filter((skill) => !resumeSkillsLower.has(skill.toLowerCase()));

  const allKeywords = extractTopKeywords(jd);
  const skillTokens = new Set();
  for (const info of jdSkillsResult.found.values()) {
    for (const alias of info.aliases) {
      tokenize(alias).forEach((token) => skillTokens.add(token));
    }
    tokenize(info.name).forEach((token) => skillTokens.add(token));
  }

  const generalKeywords = allKeywords.filter((keyword) => !skillTokens.has(keyword));
  const matchedKeywords = generalKeywords.filter((keyword) => containsToken(resumeLower, keyword));
  const missingKeywords = generalKeywords.filter((keyword) => !containsToken(resumeLower, keyword));

  const skillScore = jdSkills.length ? (matchedSkills.length / jdSkills.length) * 100 : null;
  const keywordScore = generalKeywords.length
    ? (matchedKeywords.length / generalKeywords.length) * 100
    : null;

  let score;
  if (skillScore !== null && keywordScore !== null) {
    score = Math.round(skillScore * 0.68 + keywordScore * 0.32);
  } else {
    score = Math.round(skillScore ?? keywordScore ?? 0);
  }
  score = Math.max(0, Math.min(100, score));

  let verdict = 'Low alignment';
  let tone = 'low';
  if (score >= 80) {
    verdict = 'Strong alignment';
    tone = 'strong';
  } else if (score >= 65) {
    verdict = 'Good alignment';
    tone = 'good';
  } else if (score >= 45) {
    verdict = 'Partial alignment';
    tone = 'partial';
  }

  const yearMatches = [...jd.matchAll(/(\d{1,2})\s*\+?\s*(?:years?|yrs?)/gi)]
    .map((match) => Number(match[1]))
    .filter((value) => value >= 1 && value <= 30);
  const requiredYears = yearMatches.length ? Math.max(...yearMatches) : null;
  const meetsRequiredYears =
    requiredYears === null ? null : Number(yearsExperience) >= requiredYears;

  const gaps = [];
  const seenMissing = new Set();
  for (const item of [...missingSkills, ...missingKeywords]) {
    const key = item.toLowerCase();
    if (seenMissing.has(key)) continue;
    seenMissing.add(key);
    gaps.push(item);
    if (gaps.length >= 8) break;
  }

  const parts = [];
  if (jdSkills.length) {
    parts.push(
      `Covers ${matchedSkills.length} of ${jdSkills.length} named skills from the job description`
    );
  }
  if (generalKeywords.length) {
    parts.push(
      `${matchedKeywords.length} of ${generalKeywords.length} other key terms appear in the resume`
    );
  }
  if (requiredYears !== null) {
    parts.push(
      meetsRequiredYears
        ? `experience meets the ${requiredYears}+ year ask`
        : `the role asks for ${requiredYears}+ years; about ${yearsExperience} detected`
    );
  }

  const summaryText = parts.length
    ? `${parts
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join('. ')}.`
    : '';

  return {
    score,
    verdict,
    tone,
    summaryText,
    matchedSkills: matchedSkills.slice(0, 12),
    missingSkills: missingSkills.slice(0, 10),
    matchedKeywords: matchedKeywords.slice(0, 8),
    missingKeywords: missingKeywords.slice(0, 8),
    gaps: gaps.slice(0, 8),
    requiredYears,
    meetsRequiredYears,
    skillCoverage: jdSkills.length ? Math.round((matchedSkills.length / jdSkills.length) * 100) : null,
    keywordCoverage: generalKeywords.length
      ? Math.round((matchedKeywords.length / generalKeywords.length) * 100)
      : null,
  };
}

function buildInterviewProbes({ jobMatch, experience, achievements, topSkills }) {
  const probes = [];
  const add = (probe) => {
    const value = String(probe || '').trim();
    if (value && !probes.includes(value)) probes.push(value);
  };

  if (jobMatch && jobMatch.missingSkills.length) {
    add(
      `The role calls for ${jobMatch.missingSkills[0]}, which isn't prominent on the resume. How would you ramp up?`
    );
  }

  if (achievements && achievements.length) {
    const achievement = achievements[0].text.replace(/\.$/, '');
    add(`Walk us through how you achieved this result: ${achievement.length > 160 ? `${achievement.slice(0, 159)}\u2026` : achievement}.`);
  }

  if (experience && experience.length) {
    const role = experience[0];
    const scope = role.company ? `as ${role.title} at ${role.company}` : `as ${role.title}`;
    add(`What was your scope, team size, and biggest measurable impact ${scope}?`);
  } else if (topSkills && topSkills.length) {
    add(`Where have you applied ${topSkills[0]} in a real project, and what trade-offs did you make?`);
  }

  if (jobMatch && jobMatch.matchedSkills.length) {
    add(`Which project best demonstrates your ${jobMatch.matchedSkills[0]} experience?`);
  }

  return probes.slice(0, 3);
}

module.exports = {
  buildJobMatch,
  buildInterviewProbes,
  extractTopKeywords,
  containsToken,
};
