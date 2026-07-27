// ================================================================
// UTILS
// ================================================================
const sleep = ms => new Promise(r => setTimeout(r, ms));

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function escapeCsv(val) {
  if (val == null) return '';
  const s = String(val);
  return (s.includes(',') || s.includes('"') || s.includes('\n'))
    ? `"${s.replace(/"/g, '""')}"` : s;
}

function downloadCsv(filename, rows, { bom = false } = {}) {
  let csv = rows.map(r => r.map(escapeCsv).join(',')).join('\n');
  if (bom) csv = '\uFEFF' + csv;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const a    = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  URL.revokeObjectURL(url);
}

function workUrl(work) {
  if (work.doi) return work.doi.startsWith('http') ? work.doi : `https://doi.org/${work.doi}`;
  return work.id || '#';
}

function oaId(work) {
  return (work.id || '').split('/').pop() || '';
}

function oaAuthorId(authorship) {
  const id = authorship?.author?.id;
  if (!id) return '';
  return id.replace('https://openalex.org/', '').split('/').pop() || '';
}

function formatTitlePhraseClause() {
  if (!S.titlePhrases.length) return '';
  const joiner = S.titleBooleanMode === 'AND' ? ' AND ' : ' OR ';
  return S.titlePhrases.map(p => `"${p}"`).join(joiner);
}
