// ================================================================
// CSV EXPORT
// ================================================================
function pickExportAuthors(authorships) {
  if (!authorships?.length) return [];
  const withId = authorships.filter(a => a.author?.id);
  if (!withId.length) return [];
  const corresponding = withId.filter(a => a.is_corresponding === true);
  if (corresponding.length) return corresponding;
  return [withId[withId.length - 1]];
}

function buildAuthorExportRows(works) {
  const journal = S.selectedSource?.display_name || '';
  const period  = `${S.fromYear}–${S.toYear}`;
  const phraseClause = formatTitlePhraseClause();
  const phraseNote = phraseClause ? ` · title: ${phraseClause}` : '';
  const seen    = new Map();

  works.forEach((w, i) => {
    const paperRank = i + 1;
    for (const a of pickExportAuthors(w.authorships)) {
      const id = oaAuthorId(a);
      if (!id || !/^A\d+$/.test(id)) continue;
      const name = a.author?.display_name || '';
      const inst = a.institutions?.[0]?.display_name || '';
      const paper = { title: w.display_name || '', year: w.publication_year || '', rank: paperRank };
      if (!seen.has(id)) {
        seen.set(id, { id, name, institution: inst, papers: [paper] });
      } else {
        seen.get(id).papers.push(paper);
      }
    }
  });

  const rows = [];
  let rank = 0;
  for (const entry of seen.values()) {
    rank++;
    const k     = entry.papers.length;
    const first = entry.papers[0];
    let note = `from citations-summoner · ${journal} ${period}${phraseNote} · ${first.title} (${first.year})`;
    if (k > 1) {
      note = `from citations-summoner · ${journal} ${period}${phraseNote} · appears on ${k} papers · ${first.title} (${first.year})`;
    }
    rows.push({
      rank,
      name: entry.name,
      openAlexId: entry.id,
      institution: entry.institution,
      note,
    });
  }
  return rows;
}

function exportCSV() {
  const works = visibleWorks();

  const typeLabel = S.typeFilter === 'article' ? 'Research Articles'
                  : S.typeFilter === 'review'  ? 'Reviews' : 'All types';
  const sortLabel = S.sortBy === 'cited_by_count' ? 'Citation Count'
                  : S.sortBy === 'fwci'           ? 'FWCI' : 'Year';
  const { subfields, topicsBySubfield } = S.topicIndex;
  const sfLabel   = S.subfieldFilter
    ? subfields.find(s => s.id === S.subfieldFilter)?.display_name || '' : '';
  const tLabel    = S.topicFilter
    ? Object.values(topicsBySubfield).flat().find(t => t.id === S.topicFilter)?.display_name || '' : '';

  let titleStr = `Citations Summoner — Journal: ${S.selectedSource?.display_name || ''}` +
    ` | Period: ${S.fromYear}–${S.toYear}` +
    ` | Type: ${typeLabel}` +
    ` | Sorted by: ${sortLabel}`;
  if (sfLabel) titleStr += ` | Subfield: ${sfLabel}`;
  if (tLabel)  titleStr += ` | Topic: ${tLabel}`;
  if (S.titlePhrases.length) {
    titleStr += ` | Title contains: ${formatTitlePhraseClause()}`;
  }

  const colHeaders = S.crossrefEnriched
    ? ['Rank','Title','DOI','Work OpenAlex ID','Authors','Year','Citation Count','FWCI','Type (OpenAlex)','Type (Crossref)','Reclassified','OA Status','Retracted']
    : ['Rank','Title','DOI','Work OpenAlex ID','Authors','Year','Citation Count','FWCI','Type','OA Status','Retracted'];
  const rows = works.map((w, i) => {
    const { csv: authCsv } = formatAuthors(w.authorships);
    const doi  = w.doi ? (w.doi.startsWith('http') ? w.doi : `https://doi.org/${w.doi}`) : '';
    const fwci = w.fwci != null ? w.fwci : '';
    const oaStatus = w.open_access?.oa_status || 'unknown';
    const base = [
      i + 1, w.display_name || '', doi, oaId(w), authCsv,
      w.publication_year || '', w.cited_by_count ?? '', fwci,
    ];
    if (S.crossrefEnriched) {
      const { upgraded } = reconciledType(w);
      return [...base, w.type || '', w.crossref_type || '', upgraded ? 'Yes' : 'No', oaStatus, w.is_retracted ? 'Yes' : 'No'];
    }
    return [...base, w.type || '', oaStatus, w.is_retracted ? 'Yes' : 'No'];
  });

  const allRows = [[titleStr], [], colHeaders, ...rows];
  const fname = `citations-summoner_${(S.selectedSource?.display_name || 'journal').replace(/[^a-z0-9]/gi, '_').slice(0, 40)}_${S.fromYear}-${S.toYear}.csv`;
  downloadCsv(fname, allRows, { bom: true });
}

function exportAuthorsCSV() {
  const works   = visibleWorks();
  const authors = buildAuthorExportRows(works);
  if (!authors.length) {
    alert('No authors to export from the current results.');
    return;
  }
  const hasInst = authors.some(a => a.institution);
  const headers = hasInst
    ? ['Rank', 'Name', 'OpenAlex ID', 'Institution', 'Note']
    : ['Rank', 'Name', 'OpenAlex ID', 'Note'];
  const rows = authors.map(a => hasInst
    ? [a.rank, a.name, a.openAlexId, a.institution, a.note]
    : [a.rank, a.name, a.openAlexId, a.note]);
  const fname = `citations-summoner_authors_${(S.selectedSource?.display_name || 'journal').replace(/[^a-z0-9]/gi, '_').slice(0, 40)}_${S.fromYear}-${S.toYear}.csv`;
  downloadCsv(fname, [headers, ...rows], { bom: true });
}
