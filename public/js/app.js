'use strict';

(function () {
  const { el, icon, initials, formatDate, statusMeta, api, toast, formatBytes } = window.RL;

  const form = document.getElementById('analyzeForm');
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('fileInput');
  const dropzoneEmpty = document.getElementById('dropzoneEmpty');
  const fileSelected = document.getElementById('fileSelected');
  const fileName = document.getElementById('fileName');
  const fileSize = document.getElementById('fileSize');
  const fileRemove = document.getElementById('fileRemove');
  const resumeText = document.getElementById('resumeText');
  const jobDescription = document.getElementById('jobDescription');
  const analyzeButton = document.getElementById('analyzeButton');
  const formStatus = document.getElementById('formStatus');
  const sampleButton = document.getElementById('sampleButton');
  const tabs = [...document.querySelectorAll('.tab')];
  const panels = {
    upload: document.getElementById('panel-upload'),
    paste: document.getElementById('panel-paste'),
  };

  const requestedTab = new URLSearchParams(window.location.search).get('tab');
  let mode = requestedTab === 'paste' ? 'paste' : 'upload';
  let selectedFile = null;
  let busy = false;

  function setStatus(message, variant = 'error') {
    if (!message) {
      formStatus.hidden = true;
      formStatus.textContent = '';
      formStatus.className = 'form-status';
      return;
    }
    formStatus.hidden = false;
    formStatus.className = `form-status form-status-${variant}`;
    formStatus.textContent = '';
    formStatus.append(icon(variant === 'error' ? 'close' : 'checkCircle'));
    formStatus.append(el('span', { text: message }));
  }

  function setBusy(value) {
    busy = value;
    analyzeButton.disabled = value;
    analyzeButton.classList.toggle('is-loading', value);
    analyzeButton.setAttribute('aria-busy', String(value));
    const label = analyzeButton.querySelector('.button-label');
    if (value) {
      label.textContent = 'Reading the resume…';
    } else {
      label.textContent = 'Build candidate brief';
    }
  }

  function switchTab(next) {
    mode = next;
    for (const tab of tabs) {
      const active = tab.dataset.tab === next;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    }
    for (const [key, panel] of Object.entries(panels)) {
      panel.hidden = key !== next;
    }
    setStatus('');
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => switchTab(tab.dataset.tab));
    tab.addEventListener('keydown', (event) => {
      let nextIndex = null;
      if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
      if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
      if (event.key === 'Home') nextIndex = 0;
      if (event.key === 'End') nextIndex = tabs.length - 1;
      if (nextIndex === null) return;
      event.preventDefault();
      tabs[nextIndex].focus();
      switchTab(tabs[nextIndex].dataset.tab);
    });
  });

  switchTab(mode);

  function validateFile(file) {
    if (!file) return 'No file selected.';
    const extension = (file.name.split('.').pop() || '').toLowerCase();
    if (!['pdf', 'docx', 'txt', 'md'].includes(extension)) {
      return 'Please choose a PDF, DOCX, TXT, or MD file.';
    }
    if (file.size > 10 * 1024 * 1024) {
      return 'That file is larger than 10 MB. Please choose a smaller file.';
    }
    if (file.size < 100) {
      return 'That file looks empty. Please choose another file.';
    }
    return '';
  }

  function showFile(file) {
    const error = validateFile(file);
    if (error) {
      setStatus(error);
      return;
    }
    selectedFile = file;
    fileName.textContent = file.name;
    fileSize.textContent = [formatBytes(file.size), 'Ready to analyze'].filter(Boolean).join(' · ');
    dropzoneEmpty.hidden = true;
    fileSelected.hidden = false;
    dropzone.classList.add('has-file');
    setStatus('');
  }

  function clearFile() {
    selectedFile = null;
    fileInput.value = '';
    dropzoneEmpty.hidden = false;
    fileSelected.hidden = true;
    dropzone.classList.remove('has-file');
  }

  dropzone.addEventListener('click', (event) => {
    if (event.target.closest('#fileRemove')) return;
    fileInput.click();
  });

  dropzone.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      fileInput.click();
    }
  });

  fileInput.addEventListener('change', () => {
    if (fileInput.files && fileInput.files[0]) showFile(fileInput.files[0]);
  });

  fileRemove.addEventListener('click', (event) => {
    event.stopPropagation();
    clearFile();
  });

  ['dragenter', 'dragover'].forEach((type) => {
    dropzone.addEventListener(type, (event) => {
      event.preventDefault();
      dropzone.classList.add('is-dragging');
    });
  });

  ['dragleave', 'dragend'].forEach((type) => {
    dropzone.addEventListener(type, () => dropzone.classList.remove('is-dragging'));
  });

  dropzone.addEventListener('drop', (event) => {
    event.preventDefault();
    dropzone.classList.remove('is-dragging');
    const file = event.dataTransfer?.files?.[0];
    if (file) showFile(file);
  });

  // Prevent the browser from navigating away when a file misses the dropzone.
  window.addEventListener('dragover', (event) => event.preventDefault());
  window.addEventListener('drop', (event) => {
    if (!event.target.closest('#dropzone')) event.preventDefault();
  });

  sampleButton.addEventListener('click', async () => {
    if (busy) return;
    sampleButton.disabled = true;
    setStatus('');
    try {
      const sample = await api('/api/sample');
      switchTab('paste');
      resumeText.value = sample.resume;
      jobDescription.value = sample.jobDescription || '';
      toast('Sample resume loaded. Build the brief to see it analyzed.');
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      document
        .getElementById('analyzer')
        .scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
    } catch (error) {
      setStatus(error.message || 'Could not load the sample resume.');
    } finally {
      sampleButton.disabled = false;
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy) return;
    setStatus('');

    const payload = new FormData();
    if (mode === 'upload') {
      if (!selectedFile) {
        setStatus('Choose a resume file first, or switch to Paste text.');
        dropzone.focus();
        return;
      }
      payload.append('resume', selectedFile, selectedFile.name);
    } else {
      const text = resumeText.value.trim();
      if (text.length < 80) {
        setStatus('Paste a little more resume text — at least a few lines.');
        resumeText.focus();
        return;
      }
      payload.append('text', text);
      payload.append('fileName', 'pasted-resume.txt');
    }
    payload.append('jobDescription', jobDescription.value.trim());

    setBusy(true);
    try {
      const data = await api('/api/analyze', { method: 'POST', body: payload });
      analyzeButton.querySelector('.button-label').textContent = 'Brief ready — opening…';
      window.location.assign(`/report/${data.report.id}`);
    } catch (error) {
      setBusy(false);
      setStatus(error.message || 'We could not analyze that resume. Please try again.');
    }
  });

  async function loadRecent() {
    try {
      const data = await api('/api/reports');
      const reports = (data.reports || []).slice(0, 3);
      if (!reports.length) return;
      const section = document.getElementById('recentSection');
      const list = document.getElementById('recentList');
      list.textContent = '';

      for (const report of reports) {
        const status = statusMeta(report.review?.status);
        const card = el('a', { class: 'recent-card', href: `/report/${report.id}` }, [
          el('div', { class: 'recent-card-top' }, [
            el('span', { class: 'avatar avatar-sm', text: initials(report.candidate?.name) }),
            el('span', { class: `status-pill ${status.className}`, text: status.label }),
          ]),
          el('div', { class: 'recent-card-body' }, [
            el('h3', { text: report.candidate?.name || 'Candidate' }),
            el('p', { text: report.candidate?.headline || 'Candidate brief' }),
            el('div', { class: 'recent-card-meta' }, [
              el('span', { text: formatDate(report.createdAt) }),
              report.score !== null && report.score !== undefined
                ? el('span', { class: 'mini-score', text: `${report.score}% match` })
                : null,
            ]),
          ]),
        ]);
        list.append(card);
      }
      section.hidden = false;
    } catch {
      // Recent briefs are a progressive enhancement.
    }
  }

  loadRecent();
})();
