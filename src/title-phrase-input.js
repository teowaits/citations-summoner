// ================================================================
// TITLE PHRASE INPUT — vanilla chip widget (fetch-time filter UI)
// Mutates S.titlePhrases / S.titleBooleanMode. Does NOT auto-search
// (same as Year/Type — user presses Search).
// ================================================================
const FILTER_SYNTAX_CHARS = /[,:|()]/;

function normalisePreset(entry) {
  if (typeof entry === 'string') {
    const phrase = entry.trim();
    return { label: phrase, phrase };
  }
  const phrase = entry.phrase?.trim() ?? '';
  return { label: entry.label?.trim() || phrase, phrase };
}

function renderTitlePhraseInput() {
  const root = document.getElementById('title-phrase-root');
  if (!root) return;

  const presets = (typeof PRESET_TITLE_PHRASES !== 'undefined' ? PRESET_TITLE_PHRASES : [])
    .map(normalisePreset).filter(p => p.phrase);
  const atLimit = S.titlePhrases.length >= MAX_TITLE_PHRASES;
  const draft = root.querySelector('#title-phrase-draft')?.value ?? '';
  const showSanitizeWarn = FILTER_SYNTAX_CHARS.test(draft);

  const boolToggle = S.titlePhrases.length > 1
    ? `<div class="type-toggle title-bool-toggle" title="Combine phrases with OR or AND">
         <button type="button" class="tbtn${S.titleBooleanMode === 'OR' ? ' active' : ''}" data-title-bool="OR">OR</button>
         <button type="button" class="tbtn${S.titleBooleanMode === 'AND' ? ' active' : ''}" data-title-bool="AND">AND</button>
       </div>`
    : '';

  const chips = S.titlePhrases.length
    ? `<div class="phrase-chips">${S.titlePhrases.map((p, i) =>
        `<span class="phrase-chip">${esc(p)}<button type="button" class="phrase-chip-x" data-remove-phrase="${i}" aria-label="Remove ${esc(p)}">×</button></span>`
      ).join('')}</div>`
    : '';

  const presetBtns = presets.length
    ? `<div class="phrase-presets">
         <span class="ex-hint">Quick add</span>
         ${presets.map(({ label, phrase }) => {
           const active = S.titlePhrases.some(p => p.toLowerCase() === sanitizeTitlePhrase(phrase).toLowerCase());
           const blocked = atLimit || active;
           return `<button type="button" class="ex-btn phrase-preset${active ? ' on' : ''}"
             data-preset-phrase="${esc(phrase)}"
             title="${label !== phrase ? esc(phrase) : ''}"
             ${blocked ? 'disabled' : ''}>${active ? '✓ ' : '+ '}${esc(label)}</button>`;
         }).join('')}
       </div>`
    : '';

  root.innerHTML = `
    <div class="title-phrase-hdr">
      <div class="ctrl-label">Title contains</div>
      ${boolToggle}
    </div>
    ${chips}
    ${presetBtns}
    <div class="phrase-input-row">
      <input type="text" id="title-phrase-draft" class="phrase-draft"
        placeholder="${atLimit ? `Maximum ${MAX_TITLE_PHRASES} phrases` : 'Type a phrase and press Enter…'}"
        value="${esc(draft)}"
        ${atLimit ? 'disabled' : ''}
        autocomplete="off" spellcheck="false" />
    </div>
    ${atLimit ? `<p class="phrase-hint">Maximum of ${MAX_TITLE_PHRASES} phrases reached.</p>` : ''}
    ${showSanitizeWarn ? `<p class="phrase-warn">Commas, colons, pipes, and parentheses aren't supported in title search and will be removed.</p>` : ''}
    <p class="phrase-hint">Fetch-time filter (press Search). Stemmed matching — e.g. “closed loop” also matches “closing loops”.</p>
  `;

  const input = root.querySelector('#title-phrase-draft');
  if (input && draft) {
    input.focus();
    input.setSelectionRange(draft.length, draft.length);
  }
}

function addTitlePhrase(raw) {
  const cleaned = sanitizeTitlePhrase(raw);
  if (!cleaned || S.titlePhrases.length >= MAX_TITLE_PHRASES) return;
  if (S.titlePhrases.some(p => p.toLowerCase() === cleaned.toLowerCase())) return;
  S.titlePhrases = [...S.titlePhrases, cleaned];
  renderTitlePhraseInput();
}

function removeTitlePhrase(index) {
  S.titlePhrases = S.titlePhrases.filter((_, i) => i !== index);
  if (S.titlePhrases.length < 2) S.titleBooleanMode = 'OR';
  renderTitlePhraseInput();
}

function initTitlePhraseInput() {
  const root = document.getElementById('title-phrase-root');
  if (!root) return;
  renderTitlePhraseInput();

  root.addEventListener('click', e => {
    const rem = e.target.closest('[data-remove-phrase]');
    if (rem) {
      removeTitlePhrase(+rem.dataset.removePhrase);
      return;
    }
    const preset = e.target.closest('[data-preset-phrase]');
    if (preset && !preset.disabled) {
      addTitlePhrase(preset.dataset.presetPhrase);
      return;
    }
    const boolBtn = e.target.closest('[data-title-bool]');
    if (boolBtn) {
      S.titleBooleanMode = boolBtn.dataset.titleBool;
      renderTitlePhraseInput();
    }
  });

  root.addEventListener('keydown', e => {
    if (e.target.id !== 'title-phrase-draft') return;
    if (e.key === 'Enter') {
      e.preventDefault();
      addTitlePhrase(e.target.value);
    } else if (e.key === 'Escape') {
      e.target.value = '';
      renderTitlePhraseInput();
    }
  });

  root.addEventListener('input', e => {
    if (e.target.id !== 'title-phrase-draft') return;
    // Re-render only to toggle sanitize warning; preserve draft via query before overwrite
    const warn = root.querySelector('.phrase-warn');
    const shouldWarn = FILTER_SYNTAX_CHARS.test(e.target.value);
    if (shouldWarn && !warn) {
      const hint = root.querySelector('.phrase-hint');
      const p = document.createElement('p');
      p.className = 'phrase-warn';
      p.textContent = "Commas, colons, pipes, and parentheses aren't supported in title search and will be removed.";
      hint?.before(p);
    } else if (!shouldWarn && warn) {
      warn.remove();
    }
  });
}
