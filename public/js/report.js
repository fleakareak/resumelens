'use strict';

(function () {
  const {
    el,
    icon,
    initials,
    formatDate,
    statusMeta,
    scoreTone,
    renderHighlighted,
    api,
    copyText,
    toast,
  } = window.RL;

  const reportId = window.location.pathname.split('/').filter(Boolean).pop();
  const loadingState = document.getElementById('loadingState');
  const errorState = document.getElementById('errorState');
  const errorMessage = document.getElementById('errorMessage');
  const reportContent = document.getElementById('reportContent');
  const headerStatus = document.getElementById('headerStatus');
  const reviewStatusPill = document.getElementById('reviewStatusPill');
  const reviewCaption = document.getElementById('reviewCaption');
  const reviewButtons = [...document.querySelectorAll('[data-review]')];
  const copyLinkBtn = document.getElementById('copyLinkBtn');
  const printBtn = document.getElementById('printBtn');

  let report = null;

  function showError(message) {
    loadingState.hidden = true;
    reportContent.hidden = true;
    errorState.hidden = false;
    if (message) errorMessage.textContent = message;
  }

  function valueOrDash(value) {
    return value === null || value === undefined || value === '' ? '—' : value;
  }

  function yearsLabel(months) {
    const total = Number(months) || 0;
    if (total >= 12) {
      const years = (total / 12).toFixed(1).replace(/\.0$/, '');
      return `${years} yrs`;
    }
    if (total > 0) return `${total} mos`;
    return '—';
  }

  function buildScoreRing(container, score) {
    const size = 96;
    const stroke = 7;
    const radius = (size - stroke) / 2;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference * (1 - Math.max(0, Math.min(100, score)) / 100);
    const svgNs = 'http://www.w3.org/2000/svg';
    container.textContent = '';
    container.className = `score-ring tone-${scoreTone(score)}`;

    const svg = document.createElementNS(svgNs, 'svg');
    svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
    svg.setAttribute('class', 'score-ring-svg');
    svg.setAttribute('aria-hidden', 'true');

    const track = document.createElementNS(svgNs, 'circle');
    track.setAttribute('cx', String(size / 2));
    track.setAttribute('cy', String(size / 2));
    track.setAttribute('r', String(radius));
    track.setAttribute('class', 'ring-track');

    const value = document.createElementNS(svgNs, 'circle');
    value.setAttribute('cx', String(size / 2));
    value.setAttribute('cy', String(size / 2));
    value.setAttribute('r', String(radius));
    value.setAttribute('class', 'ring-value');
    value.setAttribute('stroke-dasharray', String(circumference));
    value.setAttribute('stroke-dashoffset', String(offset));
    value.setAttribute('transform', `rotate(-90 ${size / 2} ${size / 2})`);

    svg.append(track, value);
    container.append(svg);
    container.append(
      el('span', { class: 'ring-center' }, [
        el('strong', { text: String(score) }),
        el('span', { text: '%' }),
      ])
    );
  }

  function addContactItem(container, kind, label, href) {
    const content = [
      icon(kind),
      el('span', { class: 'contact-value', text: label }),
    ];
    const node = href
      ? el('a', { class: 'contact-chip', href, target: href.startsWith('http') ? '_blank' : null, rel: href.startsWith('http') ? 'noopener noreferrer' : null }, content)
      : el('span', { class: 'contact-chip' }, content);
    container.append(node);
  }

  function renderCoverContact(container, candidate) {
    container.textContent = '';
    let items = 0;
    if (candidate.email) {
      addContactItem(container, 'mail', candidate.email, `mailto:${candidate.email}`);
      items += 1;
    }
    if (candidate.phone) {
      addContactItem(container, 'phone', candidate.phone, `tel:${candidate.phone.replace(/[^\d+]/g, '')}`);
      items += 1;
    }
    if (candidate.location) {
      addContactItem(container, 'pin', candidate.location);
      items += 1;
    }
    for (const link of candidate.links || []) {
      addContactItem(container, 'link', link.label || link.display, link.url);
      items += 1;
    }
    if (!items) {
      container.append(el('span', { class: 'contact-chip contact-chip-empty' }, [icon('mail'), el('span', { text: 'Contact details not detected' })]));
    }
  }

  function renderStats(stats) {
    document.getElementById('statExperience').textContent = yearsLabel(stats.monthsExperience);
    document.getElementById('statRoles').textContent = valueOrDash(stats.rolesCount);
    document.getElementById('statSkills').textContent = valueOrDash(stats.skillsCount);
    document.getElementById('statAchievements').textContent = valueOrDash(stats.quantifiedCount);

    const matchWrap = document.getElementById('statMatchWrap');
    if (stats.matchScore !== null && stats.matchScore !== undefined) {
      document.getElementById('statMatch').textContent = `${stats.matchScore}%`;
      matchWrap.hidden = false;
    } else {
      matchWrap.hidden = true;
    }
  }

  function renderScorePanel(jobMatch) {
    const scorePanel = document.getElementById('scorePanel');
    const profilePanel = document.getElementById('profilePanel');

    if (jobMatch) {
      scorePanel.hidden = false;
      profilePanel.hidden = true;
      buildScoreRing(document.getElementById('scoreRing'), jobMatch.score);
      document.getElementById('scoreVerdict').textContent = jobMatch.verdict;
      document.getElementById('scoreNote').textContent = jobMatch.summaryText || '';
      const skillsCoverage = jobMatch.skillCoverage;
      const keywordCoverage = jobMatch.keywordCoverage;
      document.getElementById('skillsCoverage').textContent = skillsCoverage === null ? '—' : `${skillsCoverage}%`;
      document.getElementById('keywordCoverage').textContent = keywordCoverage === null ? '—' : `${keywordCoverage}%`;
      document.getElementById('skillsBar').style.width = `${skillsCoverage || 0}%`;
      document.getElementById('keywordBar').style.width = `${keywordCoverage || 0}%`;
    } else {
      scorePanel.hidden = true;
      profilePanel.hidden = false;
      const months = report.stats.monthsExperience || 0;
      document.getElementById('profileYears').textContent =
        months >= 12 ? (months / 12).toFixed(1).replace(/\.0$/, '') : months > 0 ? '<1' : '—';
      document.getElementById('profileNote').textContent = report.experience.length
        ? `${report.experience.length} role${report.experience.length === 1 ? '' : 's'} detected in the work history. Add a job description next time to see fit and gaps.`
        : 'No dated roles were detected. Check the source resume for details.';
    }
  }

  function renderJobCard(jobMatch) {
    const card = document.getElementById('jobCard');
    if (!jobMatch) {
      card.hidden = true;
      return;
    }
    card.hidden = false;
    document.getElementById('jobScorePill').textContent = `${jobMatch.score}%`;
    document.getElementById('jobSummary').textContent = jobMatch.summaryText || '';

    const matched = document.getElementById('jobMatched');
    matched.textContent = '';
    matched.append(el('span', { class: 'mini-label', text: 'Matched skills' }));
    if (jobMatch.matchedSkills.length) {
      for (const skill of jobMatch.matchedSkills) {
        matched.append(el('span', { class: 'chip chip-match', text: skill }));
      }
    } else {
      matched.append(el('span', { class: 'empty-inline', text: 'No named skills overlapped.' }));
    }

    const missingWrap = document.getElementById('jobMissingWrap');
    const missing = document.getElementById('jobMissing');
    const gaps = jobMatch.gaps || jobMatch.missingKeywords || [];
    missing.textContent = '';
    if (gaps.length) {
      missingWrap.hidden = false;
      for (const item of gaps) {
        missing.append(el('span', { class: 'chip chip-gap', text: item }));
      }
    } else {
      missingWrap.hidden = true;
    }

    const yearsNote = document.getElementById('jobYears');
    if (jobMatch.requiredYears !== null) {
      yearsNote.hidden = false;
      yearsNote.className = `job-years ${jobMatch.meetsRequiredYears ? 'is-good' : 'is-warn'}`;
      yearsNote.textContent = jobMatch.meetsRequiredYears
        ? `The role asks for ${jobMatch.requiredYears}+ years; the resume timeline supports that.`
        : `The role asks for ${jobMatch.requiredYears}+ years; the detected timeline is ${report.stats.yearsExperience} years.`;
    } else {
      yearsNote.hidden = true;
    }
  }

  function switchReviewStatus(status) {
    const meta = statusMeta(status);
    for (const node of [headerStatus, reviewStatusPill]) {
      if (!node) continue;
      node.className = `status-pill ${meta.className}`;
      node.textContent = meta.label;
      node.hidden = false;
    }
    for (const button of reviewButtons) {
      const active = button.dataset.review === status;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    }
    if (status === 'shortlisted') {
      reviewCaption.textContent = 'Shortlisted — saved to this brief for your team.';
    } else if (status === 'reviewed') {
      reviewCaption.textContent = 'Marked as reviewed. No shortlist decision recorded.';
    } else if (status === 'rejected') {
      reviewCaption.textContent = 'Passed for now. This can be changed at any time.';
    } else {
      reviewCaption.textContent = 'Mark this brief to help your team track decisions.';
    }
  }

  function renderReview() {
    switchReviewStatus(report.review?.status || 'pending');
  }

  async function setReviewStatus(next) {
    if (!report) return;
    const current = report.review?.status || 'pending';
    const status = current === next ? 'pending' : next;
    for (const button of reviewButtons) button.disabled = true;
    try {
      const data = await api(`/api/reports/${report.id}/review`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      report.review = data.review;
      renderReview();
      toast(
        status === 'pending'
          ? 'Review decision cleared.'
          : `Brief marked ${status === 'rejected' ? 'passed' : status}.`
      );
    } catch (error) {
      toast(error.message || 'Could not save that decision.', 'error');
    } finally {
      for (const button of reviewButtons) button.disabled = false;
    }
  }

  function renderExperience(experience) {
    const list = document.getElementById('experienceList');
    list.textContent = '';
    document.getElementById('roleCount').textContent = experience.length
      ? `${experience.length} role${experience.length === 1 ? '' : 's'}`
      : '';

    if (!experience.length) {
      list.append(el('p', { class: 'empty-note', text: 'No dated work experience was detected. Review the source resume for the full history.' }));
      return;
    }

    for (const role of experience) {
      const head = el('div', { class: 'timeline-head' }, [
        el('div', { class: 'timeline-role' }, [
          el('h3', { text: role.title || 'Role' }),
          role.company ? el('p', { class: 'timeline-company', text: role.company }) : null,
        ]),
        el('div', { class: 'timeline-dates' }, [
          el('span', { text: role.dates || '' }),
          role.duration ? el('small', { text: role.duration }) : null,
        ]),
      ]);

      const item = el('article', { class: 'timeline-item' }, [
        el('div', { class: 'timeline-marker', 'aria-hidden': 'true' }, [el('span')]),
        el('div', { class: 'timeline-body' }, [
          head,
          role.bullets && role.bullets.length
            ? el('ul', { class: 'role-bullets' }, role.bullets.map((bullet) => el('li', { text: bullet })))
            : null,
        ]),
      ]);
      list.append(item);
    }
  }

  function renderAchievements(achievements) {
    const list = document.getElementById('achievementsList');
    list.textContent = '';
    const empty = document.getElementById('achievementsEmpty');
    document.getElementById('achievementCount').textContent = achievements.length
      ? `${achievements.length} highlight${achievements.length === 1 ? '' : 's'}`
      : '';

    if (!achievements.length) {
      empty.hidden = false;
      return;
    }
    empty.hidden = true;

    achievements.forEach((achievement, index) => {
      list.append(
        el('div', { class: 'achievement-item' }, [
          el('span', { class: 'achievement-index', text: String(index + 1).padStart(2, '0') }),
          el('p', { class: 'achievement-text', text: achievement.text }),
          achievement.quantified
            ? el('span', { class: 'achievement-badge' }, [icon('target'), el('span', { text: 'Measured' })])
            : null,
        ])
      );
    });
  }

  function renderProbes(probes) {
    const list = document.getElementById('probesList');
    const card = document.querySelector('.probes-card');
    list.textContent = '';
    if (!probes || !probes.length) {
      card.hidden = true;
      return;
    }
    card.hidden = false;
    probes.forEach((probe, index) => {
      list.append(
        el('li', { class: 'probe-item' }, [
          el('span', { class: 'probe-number', text: `Q${index + 1}` }),
          el('p', { text: probe }),
        ])
      );
    });
  }

  function renderSnapshot(snapshot) {
    const list = document.getElementById('snapshotList');
    list.textContent = '';
    for (const item of snapshot || []) {
      list.append(
        el('div', { class: 'snapshot-item' }, [
          el('dt', { text: item.label }),
          el('dd', { text: item.value }),
        ])
      );
    }
    if (!snapshot || !snapshot.length) {
      list.append(el('p', { class: 'empty-note', text: 'No snapshot details available.' }));
    }
  }

  function renderSkills(skills) {
    const container = document.getElementById('skillCategories');
    const empty = document.getElementById('skillsEmpty');
    container.textContent = '';
    const categories = skills?.categories || {};
    const entries = Object.entries(categories).filter(([, values]) => values.length);
    document.getElementById('skillsCount').textContent = skills?.total ? `${skills.total} found` : '';

    if (!entries.length) {
      empty.hidden = false;
      return;
    }
    empty.hidden = true;

    for (const [category, values] of entries) {
      const group = el('div', { class: 'skill-group' }, [
        el('h3', { class: 'skill-category', text: category }),
        el('div', { class: 'chip-group' }, values.map((skill) => el('span', { class: 'chip', text: skill }))),
      ]);
      container.append(group);
    }
  }

  function renderEducation(education, certifications, languages) {
    const list = document.getElementById('educationList');
    const empty = document.getElementById('educationEmpty');
    list.textContent = '';

    if (!education.length) {
      empty.hidden = false;
    } else {
      empty.hidden = true;
      for (const item of education) {
        list.append(
          el('div', { class: 'education-item' }, [
            el('span', { class: 'education-icon' }, [icon('graduation')]),
            el('div', { class: 'education-copy' }, [
              el('h3', { text: item.degree }),
              item.institution ? el('p', { text: item.institution }) : null,
              el('span', { class: 'education-meta', text: [item.year, item.gpa ? `GPA ${item.gpa}` : '', item.field].filter(Boolean).join(' · ') }),
            ]),
          ])
        );
      }
    }

    const certWrap = document.getElementById('certWrap');
    const certList = document.getElementById('certList');
    certList.textContent = '';
    if (certifications.length) {
      certWrap.hidden = false;
      for (const cert of certifications) {
        certList.append(el('li', {}, [icon('checkCircle'), el('span', { text: cert.name })]));
      }
    } else {
      certWrap.hidden = true;
    }

    const languageWrap = document.getElementById('languageWrap');
    const languageList = document.getElementById('languageList');
    languageList.textContent = '';
    if (languages.length) {
      languageWrap.hidden = false;
      languageList.append(...languages.map((language) => el('li', { text: language })));
    } else {
      languageWrap.hidden = true;
    }
  }

  function renderContactAside(candidate) {
    const list = document.getElementById('contactList');
    list.textContent = '';
    const rows = [];

    if (candidate.email) {
      rows.push(el('a', { class: 'contact-row', href: `mailto:${candidate.email}` }, [
        el('span', { class: 'contact-row-icon' }, [icon('mail')]),
        el('span', {}, [el('small', { text: 'Email' }), el('strong', { text: candidate.email })]),
      ]));
    }
    if (candidate.phone) {
      rows.push(el('a', { class: 'contact-row', href: `tel:${candidate.phone.replace(/[^\d+]/g, '')}` }, [
        el('span', { class: 'contact-row-icon' }, [icon('phone')]),
        el('span', {}, [el('small', { text: 'Phone' }), el('strong', { text: candidate.phone })]),
      ]));
    }
    if (candidate.location) {
      rows.push(el('div', { class: 'contact-row' }, [
        el('span', { class: 'contact-row-icon' }, [icon('pin')]),
        el('span', {}, [el('small', { text: 'Location' }), el('strong', { text: candidate.location })]),
      ]));
    }
    for (const link of candidate.links || []) {
      rows.push(el('a', { class: 'contact-row', href: link.url, target: '_blank', rel: 'noopener noreferrer' }, [
        el('span', { class: 'contact-row-icon' }, [icon('link')]),
        el('span', {}, [el('small', { text: link.label || 'Link' }), el('strong', { text: link.display || link.url })]),
      ]));
    }

    if (!rows.length) {
      list.append(el('p', { class: 'empty-note', text: 'No contact details were detected.' }));
    } else {
      list.append(...rows);
    }
  }

  function renderSource(rawText, highlightTerms) {
    const source = document.getElementById('sourceText');
    renderHighlighted(source, rawText || '', highlightTerms || []);
    if (!rawText) {
      source.textContent = 'No source text available.';
    }
  }

  function renderReport(payload) {
    report = payload;
    const { candidate, meta, stats } = report;

    document.title = `${candidate.name || 'Candidate'} — Candidate brief | ResumeLens`;
    const description = document.querySelector('meta[name="description"]');
    if (description && report.summary) description.setAttribute('content', report.summary);

    document.getElementById('coverAvatar').textContent = initials(candidate.name);
    document.getElementById('candidateName').textContent = candidate.name || 'Candidate';
    document.getElementById('candidateHeadline').textContent = candidate.headline || 'Candidate brief';
    document.getElementById('candidateHeadline').hidden = !candidate.headline;
    const location = document.getElementById('candidateLocation');
    if (candidate.location) {
      location.textContent = candidate.location;
      location.hidden = false;
    } else {
      location.hidden = true;
    }
    document.getElementById('coverDate').textContent = formatDate(report.createdAt, 'long');
    document.getElementById('summaryText').textContent = report.summary || 'Summary not available.';
    renderCoverContact(document.getElementById('coverContact'), candidate);

    const fileMeta = [meta.fileName, meta.fileType, meta.pages ? `${meta.pages} page${meta.pages === 1 ? '' : 's'}` : null]
      .filter(Boolean)
      .join(' · ');
    document.getElementById('coverMeta').textContent = fileMeta;

    renderStats(stats);
    renderScorePanel(report.jobMatch);
    renderJobCard(report.jobMatch);
    renderReview();
    renderExperience(report.experience || []);
    renderAchievements(report.achievements || []);
    renderProbes(report.interviewProbes || []);
    renderSnapshot(report.snapshot || []);
    renderSkills(report.skills || {});
    renderEducation(report.education || [], report.certifications || [], report.languages || []);
    renderContactAside(candidate);
    renderSource(report.rawText, report.highlightTerms);

    document.getElementById('footFile').textContent = meta.fileName || 'the uploaded resume';
    if (meta.warnings && meta.warnings.length) {
      const footnote = document.querySelector('.report-footnote p');
      footnote.append(el('span', { class: 'foot-warning', text: ` Extraction notes: ${meta.warnings.join(' ')}` }));
    }

    loadingState.hidden = true;
    reportContent.hidden = false;
  }

  reviewButtons.forEach((button) => {
    button.addEventListener('click', () => setReviewStatus(button.dataset.review));
  });

  copyLinkBtn.addEventListener('click', async () => {
    const ok = await copyText(window.location.href);
    if (ok) {
      toast('Share link copied to your clipboard.');
      const label = copyLinkBtn.querySelector('span:last-child');
      const original = label.textContent;
      label.textContent = 'Copied';
      window.setTimeout(() => {
        label.textContent = original;
      }, 1800);
    } else {
      toast('Could not copy automatically. Copy the address bar URL instead.', 'error');
    }
  });

  printBtn.addEventListener('click', () => window.print());

  api(`/api/reports/${reportId}`)
    .then((data) => renderReport(data.report))
    .catch((error) => {
      showError(
        error.status === 404
          ? 'The link may be incomplete, or the brief may have been deleted.'
          : error.message || 'Please try again in a moment.'
      );
    });
})();
