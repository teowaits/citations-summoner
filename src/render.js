// ================================================================
// DATA HELPERS
// ================================================================
function buildTopicIndex(works) {
  const sfMap = new Map();
  const tbySf = {};
  for (const w of works) {
    const pt = w.topics?.[0];
    const sf = pt?.subfield;
    if (!sf) continue;
    if (!sfMap.has(sf.id)) { sfMap.set(sf.id, { id: sf.id, display_name: sf.display_name }); tbySf[sf.id] = new Map(); }
    if (pt.id && !tbySf[sf.id].has(pt.id)) tbySf[sf.id].set(pt.id, { id: pt.id, display_name: pt.display_name });
  }
  const subfields = [...sfMap.values()].sort((a, b) => a.display_name.localeCompare(b.display_name));
  const topicsBySubfield = {};
  for (const sfId of Object.keys(tbySf)) {
    topicsBySubfield[sfId] = [...tbySf[sfId].values()].sort((a, b) => a.display_name.localeCompare(b.display_name));
  }
  return { subfields, topicsBySubfield };
}

function filterWorks(works) {
  const { subfieldFilter: sf, topicFilter: tf } = S;
  if (!sf && !tf) return works;
  return works.filter(w => {
    const pt = w.topics?.[0];
    if (!pt) return false;
    if (sf && pt.subfield?.id !== sf) return false;
    if (tf && pt.id !== tf) return false;
    return true;
  });
}

function sortWorks(works) {
  const dir = S.sortDir === 'desc' ? -1 : 1;
  const key = S.sortBy;
  return [...works].sort((a, b) => {
    const va = a[key], vb = b[key];
    if (va == null && vb == null) return 0;
    if (va == null) return 1;
    if (vb == null) return -1;
    return (va < vb ? -1 : va > vb ? 1 : 0) * dir;
  });
}

function formatAuthors(authorships) {
  if (!authorships?.length) return { html: '—', csv: '—' };

  const corrSet = new Set(
    authorships.filter(a => a.is_corresponding === true).map(a => a.author?.id).filter(Boolean)
  );
  const hasCurr = corrSet.size > 0;
  const names   = authorships.map(a => a.author?.display_name || '?');

  if (hasCurr) {
    const starred = (name, aid) => corrSet.has(aid)
      ? `<span class="cstar">★</span> ${esc(name)}`
      : esc(name);
    const csvStarred = (name, aid) => corrSet.has(aid) ? `* ${name}` : name;

    if (authorships.length <= 3) {
      const html = names.map((n, i) => starred(n, authorships[i].author?.id)).join(', ');
      const csv  = names.map((n, i) => csvStarred(n, authorships[i].author?.id)).join(', ');
      return { html, csv };
    } else {
      const corrNames = authorships
        .filter(a => corrSet.has(a.author?.id))
        .map(a => a.author?.display_name || '?');
      const html = corrNames.map(n => `<span class="cstar">★</span> ${esc(n)}`).join(', ') +
        ` et al. (${authorships.length} authors)`;
      const csv  = corrNames.map(n => `* ${n}`).join(', ') + ` et al. (${authorships.length} authors)`;
      return { html, csv };
    }
  } else {
    if (authorships.length <= 10) {
      const html = names.map(esc).join(', ');
      return { html, csv: names.join(', ') };
    } else {
      const visible = names.slice(0, 10).map(esc).join(', ');
      const extra   = ', ' + names.slice(10).map(esc).join(', ');
      const rem     = authorships.length - 10;
      const html = `${visible}<span class="authors-extra">${extra}</span>` +
        `<button class="show-more" data-show-more>${rem} more authors</button>`;
      return { html, csv: names.join(', ') };
    }
  }
}

// ================================================================
// OA & CROSSREF HELPERS
// ================================================================
const TRULY_OA = ['gold', 'diamond', 'hybrid'];

function oaBadge(work) {
  const status = work.open_access?.oa_status;
  if (TRULY_OA.includes(status)) {
    return `<span class="oa-badge" title="Open Access — ${esc(status)}">OA</span>`;
  }
  if (status === 'green') {
    return `<span class="oa-badge-green" title="Green OA — repository copy only">Green</span>`;
  }
  return `<span class="oa-none">&mdash;</span>`;
}

function crossrefDoi(work) {
  if (!work.doi) return '';
  let doi = work.doi;
  if (doi.startsWith('http')) {
    doi = doi.replace(/^https?:\/\/doi\.org\//i, '');
  }
  return doi;
}

function reconciledType(work) {
  const oa = work.type || '—';
  if (!work.crossref_type) return { label: oa, upgraded: false, disagreement: false };
  if (oa === 'article' && work.crossref_type === 'review-article') {
    return { label: 'review★', upgraded: true, disagreement: false };
  }
  if (oa === 'review' && work.crossref_type === 'journal-article') {
    return { label: 'review⚠', upgraded: false, disagreement: true };
  }
  return { label: oa, upgraded: false, disagreement: false };
}

function countReclassified() {
  return S.works.filter(w => reconciledType(w).upgraded).length;
}

function countDisagreements() {
  return S.works.filter(w => reconciledType(w).disagreement).length;
}

function updateCrossrefBtn() {
  const btn = document.getElementById('crossref-btn');
  if (!btn) return;
  const hasResults = S.works.length > 0 && document.getElementById('results-section').classList.contains('on');
  if (!hasResults || S.loading) {
    btn.textContent = 'Check Crossref types';
    btn.disabled = true;
    return;
  }
  if (S.crossrefLoading) {
    btn.textContent = 'Crossreffing…';
    btn.disabled = true;
  } else if (S.crossrefEnriched) {
    btn.textContent = '✓ Types cross-checked';
    btn.disabled = true;
  } else {
    btn.textContent = 'Check Crossref types';
    btn.disabled = false;
  }
}

async function enrichWithCrossref() {
  if (S.crossrefEnriched || S.crossrefLoading || !S.works.length) return;
  S.crossrefLoading = true;
  updateCrossrefBtn();

  const doiWorks = S.works.filter(w => w.doi);
  const BATCH = 5;
  for (let i = 0; i < doiWorks.length; i += BATCH) {
    const batch = doiWorks.slice(i, i + BATCH);
    await Promise.allSettled(batch.map(async w => {
      try {
        const doi = crossrefDoi(w);
        if (!doi) return;
        const url = `https://api.crossref.org/works/${encodeURIComponent(doi)}?mailto=${MAILTO}`;
        const res = await fetch(url);
        if (!res.ok) return;
        const data = await res.json();
        if (S.works.includes(w)) {
          w.crossref_type = data?.message?.type || null;
        }
      } catch { /* per-DOI */ }
    }));
    if (i + BATCH < doiWorks.length) await sleep(150);
  }

  S.crossrefEnriched = true;
  S.crossrefLoading = false;
  updateCrossrefBtn();
  renderTable();
}

// ================================================================
// RENDER
// ================================================================
function visibleWorks() {
  return sortWorks(filterWorks(S.works));
}

function renderCount(works) {
  const j     = S.selectedSource?.display_name || '';
  const total = S.works.length;
  const shown = works.length;

  let html;
  if (S.titlePhrases.length && S.phraseMatchCount != null) {
    if (S.phraseMatchCount <= 100) {
      const n = S.phraseMatchCount;
      html = `<strong>${n.toLocaleString()} total match${n !== 1 ? 'es' : ''}</strong> &mdash; ${esc(j)}, ${S.fromYear}&ndash;${S.toYear}`;
    } else {
      html = `<strong>Top 100</strong> of ${S.phraseMatchCount.toLocaleString()} total matches &mdash; ${esc(j)}, ${S.fromYear}&ndash;${S.toYear}`;
    }
  } else {
    const cap = total === 100 ? 'Top 100' : `${total}`;
    html = `<strong>${cap}</strong> most-cited paper${total !== 1 ? 's' : ''} &mdash; ${esc(j)}, ${S.fromYear}&ndash;${S.toYear}`;
  }

  if (S.typeCounts) {
    const { articles, reviews } = S.typeCounts;
    const parts = [];
    if (articles != null) parts.push(`${articles.toLocaleString()} research article${articles !== 1 ? 's' : ''}`);
    if (reviews  != null) parts.push(`${reviews.toLocaleString()} review${reviews !== 1 ? 's' : ''}`);
    if (parts.length) {
      html += `<br><span style="font-size:11px;color:var(--tx2)">${parts.join(' &middot; ')} published in this period</span>`;
    }
  }

  const trulyOA = S.works.filter(w => TRULY_OA.includes(w.open_access?.oa_status)).length;
  const greenOA = S.works.filter(w => w.open_access?.oa_status === 'green').length;
  html += `<br><span style="font-size:11px;color:var(--tx2)">${trulyOA} Gold/Diamond/Hybrid OA &middot; ${greenOA} Green OA (of top 100 shown)</span>`;

  if (S.crossrefEnriched) {
    const upgraded  = countReclassified();
    const disagreed = countDisagreements();
    const parts = [];
    if (upgraded  > 0) parts.push(`${upgraded} article${upgraded !== 1 ? 's' : ''} reclassified as review★`);
    if (disagreed > 0) parts.push(`${disagreed} review${disagreed !== 1 ? 's' : ''} labelled journal-article by Crossref (review⚠)`);
    const summary = parts.length ? parts.join(' · ') : 'No type discrepancies found';
    html += `<br><span style="font-size:11px;color:var(--tx2)">Crossref check: ${summary} — note: accuracy varies by publisher</span>`;
  }

  // Active filter chips (title phrase is fetch-time; subfield/topic are client lenses)
  if (S.subfieldFilter || S.topicFilter || S.titlePhrases.length) {
    const chipBits = [];
    if (S.titlePhrases.length) {
      chipBits.push(`<span class="filter-chip">${esc(formatTitlePhraseClause())}</span>`);
    }
    if (S.subfieldFilter || S.topicFilter) {
      const { subfields, topicsBySubfield } = S.topicIndex;
      const sfLabel  = subfields.find(s => s.id === S.subfieldFilter)?.display_name || '';
      const tLabel   = S.topicFilter
        ? Object.values(topicsBySubfield).flat().find(t => t.id === S.topicFilter)?.display_name || ''
        : '';
      const chipText = tLabel ? `${sfLabel} › ${tLabel}` : sfLabel;
      chipBits.push(`<span class="filter-chip">${esc(chipText)}</span>`);
    }
    html += `<br>${chipBits.join('')}`
          + `<span style="font-size:11px;color:var(--tx2);margin-left:6px">${shown} paper${shown !== 1 ? 's' : ''} shown</span>`;
  }

  document.getElementById('results-count').innerHTML = html;
}

function renderTopicPickers() {
  const sfSel = document.getElementById('subfield-select');
  const tSel  = document.getElementById('topic-select');
  const { subfields, topicsBySubfield } = S.topicIndex;

  if (!subfields.length) {
    sfSel.disabled = true; tSel.disabled = true;
    sfSel.innerHTML = '<option value="">All subfields</option>';
    tSel.innerHTML  = '<option value="">All topics</option>';
    return;
  }

  sfSel.innerHTML = '<option value="">All subfields</option>' +
    subfields.map(sf => `<option value="${esc(sf.id)}"${S.subfieldFilter === sf.id ? ' selected' : ''}>${esc(sf.display_name)}</option>`).join('');
  sfSel.disabled = false;

  const pool = S.subfieldFilter
    ? (topicsBySubfield[S.subfieldFilter] || [])
    : Object.values(topicsBySubfield).flat().sort((a, b) => a.display_name.localeCompare(b.display_name));

  tSel.innerHTML = '<option value="">All topics</option>' +
    pool.map(t => `<option value="${esc(t.id)}"${S.topicFilter === t.id ? ' selected' : ''}>${esc(t.display_name)}</option>`).join('');
  tSel.disabled = pool.length === 0;
}

function renderTable() {
  const works = visibleWorks();
  renderCount(works);
  renderTopicPickers();

  const tbl  = document.getElementById('results-table');
  const tbody = document.getElementById('table-body');

  tbl.classList.toggle('hide-ret', !S.hasRetracted);

  if (!works.length) {
    tbody.innerHTML = `<tr><td colspan="9" class="no-results">No papers match the current filters.</td></tr>`;
    return;
  }

  tbody.innerHTML = works.map((w, i) => {
    const { html: authHtml } = formatAuthors(w.authorships);
    const fwci   = w.fwci != null ? Number(w.fwci).toFixed(2) : '—';
    const oaCell = oaBadge(w);
    const { label: typeLabel, upgraded, disagreement } = reconciledType(w);
    const typeCls = upgraded      ? 'col-type c type-upgraded'
                  : disagreement  ? 'col-type c type-disagreement'
                  : 'col-type c';
    const retCell = w.is_retracted ? `<span class="ret-badge">RETRACTED</span>` : '';

    return `<tr>
      <td class="col-num r">${i + 1}</td>
      <td class="col-title"><a class="title-link" href="${esc(workUrl(w))}" target="_blank" rel="noopener">${esc(w.display_name || 'Untitled')}</a></td>
      <td class="col-authors authors-cell">${authHtml}</td>
      <td class="col-year r">${w.publication_year ?? '—'}</td>
      <td class="col-cit r">${(w.cited_by_count ?? 0).toLocaleString()}</td>
      <td class="col-fwci c">${fwci}</td>
      <td class="${typeCls}">${esc(typeLabel)}</td>
      <td class="col-oa c">${oaCell}</td>
      <td class="col-ret c" data-ret-col>${retCell}</td>
    </tr>`;
  }).join('');
}

function ui(state) {
  document.getElementById('loading-state').classList.toggle('on', state === 'loading');
  document.getElementById('empty-state').style.display   = state === 'empty' ? '' : 'none';
  document.getElementById('results-section').classList.toggle('on', state === 'results');
  const errEl = document.getElementById('error-msg');
  errEl.classList.toggle('on', state === 'error');
  if (state === 'error') errEl.textContent = S.error || 'An error occurred.';
}

function resetTopicPickers() {
  const sfSel = document.getElementById('subfield-select');
  const tSel  = document.getElementById('topic-select');
  sfSel.innerHTML = '<option value="">All subfields</option>';
  tSel.innerHTML  = '<option value="">All topics</option>';
  sfSel.disabled  = true;
  tSel.disabled   = true;
}
