// ================================================================
// APP — search, autocomplete, event wiring
// ================================================================
async function doSearch() {
  if (!S.selectedSource || S.loading) return;
  S.loading        = true;
  S.error          = null;
  S.works          = [];
  S.topicIndex     = { subfields: [], topicsBySubfield: {} };
  S.subfieldFilter = null;
  S.topicFilter    = null;
  S.sortBy         = 'cited_by_count';
  S.sortDir        = 'desc';
  S.hasRetracted   = false;
  S.typeCounts     = null;
  S.phraseMatchCount = null;
  S.crossrefEnriched = false;
  S.crossrefLoading  = false;
  // Note: titlePhrases / titleBooleanMode / typeFilter / years persist (query inputs)
  document.getElementById('sort-select').value = 'cited_by_count';
  resetTopicPickers();
  updateCrossrefBtn();
  ui('loading');

  try {
    const phraseOpts = {
      sourceId:   S.selectedSource.id,
      fromYear:   S.fromYear,
      toYear:     S.toYear,
      typeFilter: S.typeFilter,
      titlePhrases: S.titlePhrases,
      titleBooleanMode: S.titleBooleanMode,
    };
    const [works, typeCounts, phraseMatchCount] = await Promise.all([
      fetchTopPapers(phraseOpts),
      fetchTypeCounts({
        sourceId: S.selectedSource.id,
        fromYear: S.fromYear,
        toYear:   S.toYear,
      }),
      fetchPhraseMatchCount(phraseOpts),
    ]);
    S.works        = works;
    S.typeCounts   = typeCounts;
    S.phraseMatchCount = phraseMatchCount;
    S.hasRetracted = works.some(w => w.is_retracted === true);
    S.topicIndex   = buildTopicIndex(works);
    ui('results');
    renderTable();
  } catch (err) {
    S.error = err.message;
    ui('error');
  } finally {
    S.loading = false;
    updateCrossrefBtn();
  }
}

// ================================================================
// AUTOCOMPLETE
// ================================================================
let acTimer = null;
let acItems = [];
let acFocus = -1;

function acShow(items) {
  acItems = items;
  const dd = document.getElementById('journal-dropdown');
  if (!items.length) { dd.classList.remove('open'); return; }
  dd.innerHTML = items.map((s, i) => {
    const meta = [s.issn_l, s.works_count != null ? `${s.works_count.toLocaleString()} works` : null]
      .filter(Boolean).join(' · ');
    return `<li class="dd-item" data-idx="${i}">
      <div class="dd-name">${esc(s.display_name)}</div>
      <div class="dd-meta">${esc(meta)}</div>
    </li>`;
  }).join('');
  dd.classList.add('open');
  acFocus = -1;
}

function acHide() {
  document.getElementById('journal-dropdown').classList.remove('open');
  acFocus = -1;
}

function acMoveFocus(delta) {
  const items = document.querySelectorAll('.dd-item');
  if (!items.length) return;
  acFocus = Math.max(0, Math.min(acFocus + delta, items.length - 1));
  items.forEach((el, i) => el.classList.toggle('focused', i === acFocus));
}

function selectSource(src) {
  S.selectedSource = src;
  document.getElementById('journal-input').style.display = 'none';
  document.getElementById('pill-name').textContent  = src.display_name;
  document.getElementById('pill-issn').textContent  = src.issn_l ? `ISSN ${src.issn_l}` : '';
  document.getElementById('journal-pill').classList.add('on');
  document.getElementById('search-btn').disabled = false;
  acHide();
}

function clearSource() {
  S.selectedSource = null;
  document.getElementById('journal-input').style.display = '';
  document.getElementById('journal-input').value = '';
  document.getElementById('journal-pill').classList.remove('on');
  document.getElementById('search-btn').disabled = true;
  document.getElementById('journal-input').focus();
}

async function runExample(name) {
  if (S.loading) return;
  document.querySelectorAll('.examples .ex-btn').forEach(b => b.disabled = true);
  try {
    const results = await searchSources(name);
    if (!results.length) return;
    selectSource(results[0]);
    await doSearch();
  } finally {
    document.querySelectorAll('.examples .ex-btn').forEach(b => b.disabled = false);
  }
}

// ================================================================
// INIT
// ================================================================
document.addEventListener('DOMContentLoaded', () => {

  const fromSel = document.getElementById('from-year');
  const toSel   = document.getElementById('to-year');
  for (let y = CUR_YR; y >= 1990; y--) {
    fromSel.add(new Option(y, y, false, y === S.fromYear));
    toSel.add(new Option(y, y, false, y === S.toYear));
  }
  fromSel.addEventListener('change', () => {
    S.fromYear = +fromSel.value;
    if (S.fromYear > S.toYear) { S.toYear = S.fromYear; toSel.value = S.toYear; }
  });
  toSel.addEventListener('change', () => {
    S.toYear = +toSel.value;
    if (S.toYear < S.fromYear) { S.fromYear = S.toYear; fromSel.value = S.fromYear; }
  });

  // Work-type toggle only (scoped — title OR/AND also uses .tbtn)
  document.querySelectorAll('.filters-row .tbtn[data-type]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filters-row .tbtn[data-type]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      S.typeFilter = btn.dataset.type || null;
    });
  });

  initTitlePhraseInput();

  const inp = document.getElementById('journal-input');
  const spin = document.getElementById('ac-spin');

  inp.addEventListener('input', () => {
    const val = inp.value.trim();
    clearTimeout(acTimer);
    if (val.length < 2) { acHide(); return; }
    acTimer = setTimeout(async () => {
      spin.classList.add('on');
      try { acShow(await searchSources(val)); } catch {}
      spin.classList.remove('on');
    }, 300);
  });
  inp.addEventListener('blur', () => setTimeout(acHide, 200));
  inp.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); acMoveFocus(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); acMoveFocus(-1); }
    else if (e.key === 'Enter' && acFocus >= 0 && acItems[acFocus]) { e.preventDefault(); selectSource(acItems[acFocus]); }
    else if (e.key === 'Escape') acHide();
  });

  document.getElementById('journal-dropdown').addEventListener('mousedown', e => {
    const item = e.target.closest('.dd-item');
    if (item && acItems[+item.dataset.idx]) selectSource(acItems[+item.dataset.idx]);
  });

  document.getElementById('pill-clear').addEventListener('click', clearSource);
  document.getElementById('search-btn').addEventListener('click', doSearch);

  document.getElementById('sort-select').addEventListener('change', e => {
    S.sortBy  = e.target.value;
    S.sortDir = 'desc';
    if (S.works.length) renderTable();
  });

  document.getElementById('subfield-select').addEventListener('change', e => {
    S.subfieldFilter = e.target.value || null;
    S.topicFilter    = null;
    if (S.works.length) renderTable();
  });

  document.getElementById('topic-select').addEventListener('change', e => {
    S.topicFilter = e.target.value || null;
    if (S.works.length) renderTable();
  });

  document.getElementById('export-btn').addEventListener('click', exportCSV);
  document.getElementById('export-authors-btn').addEventListener('click', exportAuthorsCSV);
  document.getElementById('crossref-btn').addEventListener('click', enrichWithCrossref);

  document.querySelectorAll('.examples .ex-btn').forEach(btn => {
    btn.addEventListener('click', () => runExample(btn.dataset.example));
  });

  document.getElementById('table-body').addEventListener('click', e => {
    const btn = e.target.closest('[data-show-more]');
    if (!btn) return;
    const cell = btn.closest('.authors-cell');
    cell.querySelector('.authors-extra')?.classList.add('on');
    btn.remove();
  });

  const jsTip = document.createElement('div');
  jsTip.id = 'js-tip';
  document.body.appendChild(jsTip);

  function positionTip(e) {
    const tw = jsTip.offsetWidth;
    const th = jsTip.offsetHeight;
    let x = e.clientX + 14;
    let y = e.clientY - th - 10;
    if (x + tw > window.innerWidth - 8) x = e.clientX - tw - 8;
    if (y < 8) y = e.clientY + 18;
    jsTip.style.left = x + 'px';
    jsTip.style.top  = y + 'px';
  }

  document.querySelectorAll('[data-tip]').forEach(el => {
    el.addEventListener('mouseenter', e => {
      jsTip.textContent = el.dataset.tip;
      jsTip.style.display = 'block';
      positionTip(e);
    });
    el.addEventListener('mousemove', positionTip);
    el.addEventListener('mouseleave', () => { jsTip.style.display = 'none'; });
  });

  ui('empty');
  updateCrossrefBtn();
});
