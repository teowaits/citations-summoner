// ================================================================
// CONFIG — shared constants (no secrets)
// ================================================================
const BASE    = 'https://api.openalex.org';
const MAILTO  = 'teowaits@users.noreply.github.com';
const CUR_YR  = new Date().getFullYear();
const RETRIES = [1000, 3000, 8000];
const MAX_TITLE_PHRASES = 15; // keeps combined filter string under OpenAlex's ~4KB URL limit

// Preset title phrases (speed dial). Duplicated from gem_finder/src/constants.js —
// keep both lists in sync when editing either. Plain string or { label, phrase }.
const PRESET_TITLE_PHRASES = [
  'closed loop',
  'AI-driven',
  'ML-driven',
  'Autonomous',
  'Physics-informed',
  'Physics-aware',
  'Data-driven discovery',
  'High-throughput',
  'Generative',
  'De novo',
  'Inverse design',
  'Automated discovery',
  'Computational discovery',
  'Deep-learning',
  'Machine-learning',
  'Deep neural',
  'Deep feature',
  'Deep convolutional',
  'Neuromorphic',
  'Quantum-accellerated',
  'AI for Science',
  'AI4Science',
];
