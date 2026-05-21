# Citations Summoner

A browser-based bibliometric tool for surfacing the **most-cited papers published in any academic journal** within a user-defined time window, powered by the [OpenAlex](https://openalex.org) open scholarly metadata API.

Select a journal, set a year range and work type, and the tool returns up to 100 papers ranked by citation count — with FWCI, open-access status, authorship, and cascading topic filters, all client-side.

**Live demo:** [https://teowaits.github.io/citations-summoner/](https://teowaits.github.io/citations-summoner/)

---

## Features

| Feature | Detail |
|---------|--------|
| **Journal autocomplete** | Resolves journal names to OpenAlex Source IDs; debounced search with ISSN display |
| **Year range** | Configurable from/to year (1990 – present) |
| **Work type filter** | All · Research Articles (`type:article`) · Reviews (`type:review`) |
| **Top 100 most-cited papers** | Single API page, sorted by `cited_by_count` descending |
| **Period totals** | Total research articles and reviews published in the selected period (parallel API calls) |
| **Sort** | Citation count · FWCI · Year — all client-side, no re-fetch |
| **Topic / subfield filters** | Cascading Subfield → Topic pickers built from `topics[0]` of results; client-side filtering |
| **FWCI** | Field-Weighted Citation Impact displayed per paper; null shown as `—` |
| **Open access badge** | Green OA badge from `open_access.is_oa` |
| **Retracted badge** | Amber RETRACTED badge; column hidden when no retractions in results |
| **Corresponding author** | ★ prefix on corresponding authors; collapsed display for large author lists |
| **CSV export (papers)** | Visible (filtered) rows; title cell encodes full search parameters; UTF-8 BOM for Excel |
| **CSV export (authors)** | Deduped author list with OpenAlex `A…` IDs for [Published With Us Yet?](https://github.com/teowaits/published-with-us-yet) |

---

## Running Locally

No build step. No dependencies. Open the file directly:

```bash
git clone https://github.com/teowaits/citations-summoner.git
cd citations-summoner
open index.html        # macOS
# or: xdg-open index.html   (Linux)
# or: start index.html       (Windows)
```

That's it. All logic is in a single `index.html` file.

---

## How It Works

1. **Journal resolution** — journal names are resolved to OpenAlex Source IDs via the `/sources` search endpoint with `filter=type:journal`.
2. **Works fetch** — up to 100 works are retrieved from `/works` sorted by `cited_by_count:desc`, filtered by source, year range, and (optionally) work type. `select=` limits the payload to only the fields used.
3. **Period totals** — two lightweight `/works?per_page=1` calls (one for `type:article`, one for `type:review`) run concurrently with the main fetch to surface total publication counts for the period.
4. **Topic index** — a subfield → topic index is built in-memory from the `topics[0]` field of each returned work. No additional API call is made for topic enumeration.
5. **Client-side operations** — all filtering (subfield, topic), sorting (citations, FWCI, year), and CSV export operate on the fetched data with no re-fetch.

### API patterns

- `select=` field filtering to minimise response payload
- `&mailto=` polite crawling identifier on every request
- Retry with exponential backoff on 429 and 5xx responses
- Concurrent `Promise.all` for the type-count pair to avoid serial latency

### Practical limits

The tool fetches a single page of 100 results. Journals with fewer than 100 publications in the selected period return all available papers. Cursor pagination is intentionally not implemented — the goal is a fast, focused overview, not exhaustive enumeration.

---

## Data & Acknowledgements

All scholarly metadata is provided by **[OpenAlex](https://openalex.org)** — a fully open, free index of global research output maintained by [OurResearch](https://ourresearch.org). OpenAlex data is released under the [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/) public domain dedication.

> Priem, J., Piwowar, H., & Orr, R. (2022). OpenAlex: A fully-open index of the world's research. *arXiv*. https://doi.org/10.48550/arXiv.2205.01833

---

## Editorial pipeline: Published With Us Yet?

1. Run Citations Summoner on a **competitor or source journal** to surface highly cited papers in a period.
2. Click **Export authors CSV** — one row per author (corresponding authors when flagged; otherwise the last author on the list), deduped across visible papers.
3. Upload that file in **[Published With Us Yet?](https://teowaits.github.io/published-with-us-yet/)** to see which authors have (or have not) already published in your target journal.

The author export uses headers compatible with Published With Us Yet? (`Rank`, `Name`, `OpenAlex ID`, optional `Institution`, `Note`). The paper export remains separate (`Work OpenAlex ID` for papers, not authors).

---

## Part of the teowaits Bibliometric Tooling Family

| Tool | What it does |
|------|-------------|
| [Journal Overlap Finder](https://teowaits.github.io/journal-overlap/) | Authorship overlap between two sets of journals |
| Citations Summoner | Most-cited papers for any journal and time window |
| [Published With Us Yet?](https://teowaits.github.io/published-with-us-yet/) | Check whether author IDs already published in your journal |
| Journal Profile Analyser | *(coming soon)* |
| Gem Finder | *(coming soon)* |

---

## Created By

**[teowaits](https://github.com/teowaits)**

This tool was built with the assistance of [Claude Sonnet 4.6](https://www.anthropic.com/claude) by Anthropic, following OpenAlex API best practices:

- Two-step journal resolution (search → Source ID) rather than filtering by name
- `select=` field filtering to minimise response payload
- Concurrent parallel API calls to avoid serial request latency
- Client-side topic indexing and filtering to avoid redundant API calls
- Retry with exponential backoff on 429 / 5xx errors
- `&mailto=` identifier on all requests for polite crawling

---

## Changelog

| Version | Date | Changes |
|---------|------|---------|
| **1.1.0** | 2026-05-21 | Author CSV export for Published With Us Yet?; paper CSV column renamed to `Work OpenAlex ID`; ASCII `*` for corresponding authors in paper CSV; UTF-8 BOM on exports |
| **1.0.0** | 2026-05-20 | Initial release — journal autocomplete, year range and work type filters, top 100 most-cited papers, FWCI, OA and retraction badges, period article/review totals, cascading subfield/topic filters, corresponding-author display, CSV export with search parameters |

---

## License

[MIT](LICENSE)
