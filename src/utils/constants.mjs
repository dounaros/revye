/** Shared corpus conventions, patterns and safety limits. */
export { DEFAULT_CORPUS_LIMITS, DEFAULT_MAP_OUTPUT, MISSING_TIME_LABEL } from '../config/defaults.mjs';

export const CORPUS_FILE_PATTERN = /^[a-z]{5}-\d{5}\.md$/;
export const SOURCE_PREFIX = '| 来源：';
export const GITHUB_URL_PATTERN = /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/(?:blob|commit)\/[^\s]+$/;
export const SECTION_PATTERN = /^栏目：(.+?)　主题：(.+)$/;
export const UPDATE_TIME_PREFIX = '更新时间：';
export const EOF_MARKER = '(完)';

/** Fixed template line positions (0-based) for corpus document headers. */
export const HEADER_LINE = Object.freeze({
  title: 0,
  updateTime: 2,
  section: 4,
});

/** Required section labels in document order. */
export const SECTION_LABELS = Object.freeze({
  abstract: '摘要',
  body: '正文',
});
