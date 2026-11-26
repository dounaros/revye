/** Public utility barrel: text normalization, I/O helpers and corpus constants. */
export {
  CORPUS_FILE_PATTERN,
  SOURCE_PREFIX,
  GITHUB_URL_PATTERN,
  SECTION_PATTERN,
  UPDATE_TIME_PREFIX,
  EOF_MARKER,
  HEADER_LINE,
  SECTION_LABELS,
  DEFAULT_CORPUS_LIMITS,
  DEFAULT_MAP_OUTPUT,
  MISSING_TIME_LABEL,
} from './constants.mjs';
export { normalizeNewlines, splitLines, readLabeledLine, escapeMarkdownCell } from './text.mjs';
export {
  defaultIo,
  resolveIo,
  writeLines,
  cleanupPath,
  runCleanup,
  atomicWriteFile,
} from './io.mjs';
