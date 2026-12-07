'use strict';

(function () {
  const {
    el,
    icon,
    initials,
    formatDate,
    statusMeta,
    api,
    toast,
  } = window.RL;

  const list = document.getElementById('reportsList');
  const loading = document.getElementById('reportsLoading');
  const errorState = document.getElementById('reportsError');
  const emptyState = document.getElementById('emptyState');
  const emptyTitle = document.getElementById('emptyTitle');
  const emptyMessage = document.getElementById('emptyMessage');
  const clearFiltersButton = document.getElementById('clearFiltersButton');
  const retryButton = document.getElementById('retryButton');
  const searchInput = document.getElementById('searchInput');
  const filterChips = [...document.querySelectorAll('.filter-chip')];
  const resultCount = document.getElementById('resultCount');
  const summaryTotal = document.getElementById('summaryTotal');
  const summaryShortlisted = document.getElementById('summaryShortlisted');
  const summaryAvg = document.getElementById('summaryAvg');

  let reports = [];
  let statusFilter = 'all';
  let query = '';

  function yearsLabel(months) {
    const total = Number(months) || 0;
    if (total >= 12) {
      return `${(total / 12).toFixed(1).replace(/\.0$/, '')} yrs`;
    }
    if (total > 0) return `${total} mos`;
    return '—';
  }

  function updateSummary() {
    summaryTotal.textContent = String(reports.length);
    summaryShortlisted.textContent = String(
      reports.filter((report) => (report.review?.status || 'pending') === 'shortlisted').length
    );
    const scores = reports.map((report) => report.score).filter((score) => Number.isFinite(score));
    summaryAvg.textContent = scores.length
      ? `${Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length)}%`
      : '—';
  }

  function matches(report) {
    const status = report.review?.status || 'pending';
    if (statusFilter !== 'all' && status !== statusFilter) return false;
    if (!query) return true;
    const haystack = [
      report.candidate?.name,
      report.candidate?.headline,
      report.candidate?.location,
      report.fileName,
      ...(report.topSkills || []),
      ...(report.skills || []),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(query);
  }

  function buildRow(report) {
    const status = statusMeta(report.review?.status || 'pending');
    const name = report.candidate?.name || 'Candidate';
    const score = Number.isFinite(report.score) ? report.score : null;

    const row = el('article', { class: 'brief-row', dataset: { id: report.id } }, [
      el('div', { class: 'brief-candidate' }, [
        el('span', { class: 'avatar avatar-sm', 'aria-hidden': 'true', text: initials(name) }),
        el('div', { class: 'brief-copy' }, [
          el('a', { class: 'brief-name', href: `/report/${report.id}`, text: name }),
          el('p', { class: 'brief-headline', text: report.candidate?.headline || 'Candidate brief' }),
          el('span', { class: 'brief-file', title: report.fileName || '' }, [
            icon('file'),
            el('span', { text: report.fileName || 'Resume' }),
          ]),
        ]),
      ]),
      el('div', { class: 'brief-meta' }, [
        el('div', {}, [
          el('span', { text: 'Experience' }),
          el('strong', { text: yearsLabel(report.stats?.monthsExperience) }),
        ]),
        el('div', {}, [
          el('span', { text: 'Skills' }),
          el('strong', { text: report.stats?.skillsCount ? String(report.stats.skillsCount) : '—' }),
        ]),
      ]),
      el('div', { class: 'brief-score' }, [
        el('span', { class: `score-number${score === null ? ' is-empty' : ''}`, text: score === null ? '—' : `${score}%` }),
        el('span', { class: 'score-label', text: score === null ? 'No job desc.' : 'job match' }),
      ]),
      el('div', { class: 'brief-status' }, [
        el('span', { class: `status-pill ${status.className}`, text: status.label }),
        el('time', { class: 'brief-date', datetime: report.createdAt, text: formatDate(report.createdAt) }),
      ]),
      el('div', { class: 'brief-actions' }, [
        el('a', { class: 'button button-small button-outline', href: `/report/${report.id}` }, [
          el('span', { text: 'Open brief' }),
          icon('arrowRight'),
        ]),
        el('button', {
          class: 'icon-button delete-button',
          type: 'button',
          'aria-label': `Delete brief for ${name}`,
          title: 'Delete brief',
          onclick: () => deleteReport(report),
        }, [icon('trash')]),
      ]),
    ]);

    return row;
  }

  function render() {
    loading.hidden = true;
    errorState.hidden = true;

    const filtered = reports.filter(matches);
    list.textContent = '';
    updateSummary();

    for (const report of filtered) {
      list.append(buildRow(report));
    }

    if (!reports.length) {
      list.hidden = true;
      emptyState.hidden = false;
      emptyTitle.textContent = 'No briefs saved yet.';
      emptyMessage.textContent = 'Upload a resume and build your first shareable candidate brief. It only takes a few seconds.';
      clearFiltersButton.hidden = true;
      resultCount.textContent = '';
      return;
    }

    if (!filtered.length) {
      const status = statusMeta(statusFilter);
      list.hidden = true;
      emptyState.hidden = false;
      emptyTitle.textContent = 'No matching briefs.';
      emptyMessage.textContent = query
        ? `Nothing matches “${query}”${statusFilter === 'all' ? '' : ` with the status “${status.label}”`}. Try a broader search or clear the filters.`
        : `There are no briefs marked “${status.label}” yet.`;
      clearFiltersButton.hidden = false;
      resultCount.textContent = `0 of ${reports.length} briefs`;
      return;
    }

    list.hidden = false;
    emptyState.hidden = true;
    resultCount.textContent = `${filtered.length} of ${reports.length} brief${reports.length === 1 ? '' : 's'}`;
  }

  async function deleteReport(report) {
    const name = report.candidate?.name || 'this candidate';
    const ok = window.confirm(`Delete the brief for ${name}? This cannot be undone.`);
    if (!ok) return;
    try {
      await api(`/api/reports/${report.id}`, { method: 'DELETE' });
      reports = reports.filter((item) => item.id !== report.id);
      render();
      toast('Brief deleted.');
    } catch (error) {
      toast(error.message || 'Could not delete that brief.', 'error');
    }
  }

  async function loadReports() {
    loading.hidden = false;
    errorState.hidden = true;
    emptyState.hidden = true;
    list.hidden = true;
    try {
      const data = await api('/api/reports');
      reports = data.reports || [];
      render();
    } catch (error) {
      loading.hidden = true;
      errorState.hidden = false;
      toast(error.message || 'Could not load saved briefs.', 'error');
    }
  }

  function setStatusFilter(status) {
    statusFilter = status;
    for (const chip of filterChips) {
      const active = chip.dataset.status === status;
      chip.classList.toggle('is-active', active);
      chip.setAttribute('aria-pressed', String(active));
    }
    render();
  }

  searchInput.addEventListener('input', () => {
    query = searchInput.value.trim().toLowerCase();
    render();
  });

  filterChips.forEach((chip) => {
    chip.addEventListener('click', () => setStatusFilter(chip.dataset.status));
  });

  clearFiltersButton.addEventListener('click', () => {
    query = '';
    searchInput.value = '';
    setStatusFilter('all');
    searchInput.focus();
  });

  retryButton.addEventListener('click', loadReports);

  loadReports();
})();
