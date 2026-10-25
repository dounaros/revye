/** Structural validation rules for parsed corpus documents. */
import { DEFAULT_CORPUS_LIMITS, GITHUB_URL_PATTERN } from '../utils/constants.mjs';

export function resolveLimits(limits = {}) {
  return { ...DEFAULT_CORPUS_LIMITS, ...limits };
}

