// ================================================================
// STATE
// ================================================================
const S = {
  selectedSource: null,
  fromYear:  CUR_YR - 2,
  toYear:    CUR_YR,
  typeFilter: null,       // null | 'article' | 'review'

  // Fetch-time inputs (persist across searches — same lifecycle as typeFilter)
  titlePhrases:     [],   // string[]
  titleBooleanMode: 'OR', // 'OR' | 'AND'

  works:         [],
  topicIndex:    { subfields: [], topicsBySubfield: {} },
  subfieldFilter: null,
  topicFilter:    null,
  sortBy:  'cited_by_count',
  sortDir: 'desc',

  loading:      false,
  error:        null,
  hasRetracted: false,
  typeCounts:   null,   // { articles: N, reviews: N } — totals for the period
  phraseMatchCount: null, // total matches for active title filter, or null when inactive

  crossrefEnriched: false,
  crossrefLoading:  false,
};
