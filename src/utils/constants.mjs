/** Shared corpus conventions, patterns and safety limits. */
export { DEFAULT_CORPUS_LIMITS, DEFAULT_MAP_OUTPUT, MISSING_TIME_LABEL } from '../config/defaults.mjs';

export const CORPUS_FILE_PATTERN = /^[a-z]{5}-\d{5}\.md$/;
export const SOURCE_PREFIX = '| 来源：';
export const GITHUB_URL_PATTERN = /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/(?:blob|commit)\/[^\s]+$/;
export const SECTION_PATTERN = /^栏目：(.+?)　主题：(.+)$/;
export const UPDATE_TIME_PREFIX = '更新时间：';
export const EOF_MARKER = '(完)';

export const DEFAULT_CORPUS_LIMITS = Object.freeze({
  maxFileBytes: 300 * 1024,
  maxFiles: 10_000,
  maxRecords: 1_000_000,
});

export const DEFAULT_MAP_OUTPUT = 'docs/REPOSITORY_MAP.md';
