// ================================================================
// API — OpenAlex fetch helpers
// ================================================================

/** Appends api_key when OPENALEX_API_KEY is set (from config.local.js). */
function withApiKey(url) {
  const key = (typeof OPENALEX_API_KEY !== 'undefined' ? String(OPENALEX_API_KEY) : '').trim();
  if (!key) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}api_key=${encodeURIComponent(key)}`;
}

/**
 * Strips characters that break OpenAlex filter-string parsing in title.search:
 * comma, colon, pipe, parentheses. UI should warn before relying on this alone.
 */
function sanitizeTitlePhrase(phrase) {
  return String(phrase).replace(/[,:|()]/g, '').trim();
}

function appendTitlePhraseFilter(filter, titlePhrases, titleBooleanMode) {
  if (!titlePhrases?.length) return filter;
  const quoted = titlePhrases.map(p => `"${sanitizeTitlePhrase(p)}"`);
  if (titleBooleanMode === 'AND') {
    return filter + quoted.map(p => `,title.search:${p}`).join('');
  }
  return filter + `,title.search:${quoted.join('|')}`;
}

async function apiFetch(url) {
  const keyed = withApiKey(url);
  for (let i = 0; i <= 3; i++) {
    const res = await fetch(keyed);
    if (res.ok) return res.json();
    if (res.status === 429 && i < 3) {
      const after = res.headers.get('retry-after');
      await sleep(after ? parseInt(after, 10) * 1000 : RETRIES[i]);
      continue;
    }
    if (res.status >= 500 && i < 3) { await sleep(RETRIES[i]); continue; }
    const txt = await res.text().catch(() => '');
    throw new Error(`OpenAlex API error ${res.status}: ${txt.slice(0, 120)}`);
  }
}

async function searchSources(query) {
  const url = `${BASE}/sources?search=${encodeURIComponent(query)}&filter=type:journal&per_page=10` +
    `&select=id,display_name,issn_l,works_count,homepage_url&mailto=${MAILTO}`;
  const data = await apiFetch(url);
  return data.results || [];
}

async function fetchTopPapers({ sourceId, fromYear, toYear, typeFilter, titlePhrases, titleBooleanMode }) {
  const sid = sourceId.replace('https://openalex.org/', '');
  let filter = `primary_location.source.id:${sid},publication_year:${fromYear}-${toYear}`;
  if (typeFilter) filter += `,type:${typeFilter}`;
  filter = appendTitlePhraseFilter(filter, titlePhrases, titleBooleanMode);
  const sel = 'id,doi,display_name,publication_year,cited_by_count,type,open_access,is_retracted,fwci,authorships,topics';
  const url  = `${BASE}/works?filter=${filter}&sort=cited_by_count:desc&per_page=100&select=${sel}&mailto=${MAILTO}`;
  const data = await apiFetch(url);
  return data.results || [];
}

async function fetchTypeCounts({ sourceId, fromYear, toYear }) {
  const sid  = sourceId.replace('https://openalex.org/', '');
  const base = `primary_location.source.id:${sid},publication_year:${fromYear}-${toYear}`;
  const q    = `${BASE}/works?per_page=1&select=id&mailto=${MAILTO}`;
  const [artData, revData] = await Promise.all([
    apiFetch(`${q}&filter=${base},type:article`),
    apiFetch(`${q}&filter=${base},type:review`),
  ]);
  return {
    articles: artData.meta?.count ?? null,
    reviews:  revData.meta?.count ?? null,
  };
}

/** Total works matching source + year + type + title phrases (no sort). Returns null when no phrases. */
async function fetchPhraseMatchCount({ sourceId, fromYear, toYear, typeFilter, titlePhrases, titleBooleanMode }) {
  if (!titlePhrases?.length) return null;
  const sid = sourceId.replace('https://openalex.org/', '');
  let filter = `primary_location.source.id:${sid},publication_year:${fromYear}-${toYear}`;
  if (typeFilter) filter += `,type:${typeFilter}`;
  filter = appendTitlePhraseFilter(filter, titlePhrases, titleBooleanMode);
  const data = await apiFetch(`${BASE}/works?per_page=1&select=id&filter=${filter}&mailto=${MAILTO}`);
  return data.meta?.count ?? 0;
}
