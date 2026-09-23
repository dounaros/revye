import { promises as fs } from 'node:fs';
import path from 'node:path';

export const CORPUS_FILE_PATTERN = /^[a-z]{5}-\d{5}\.md$/;
export const SOURCE_PREFIX = '| 来源：';
export const GITHUB_URL_PATTERN = /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/(?:blob|commit)\/[^\s]+$/;

export const DEFAULT_CORPUS_LIMITS = Object.freeze({
  maxFileBytes: 300 * 1024,
  maxFiles: 10_000,
  maxRecords: 1_000_000,
});

/**
 * Parse a single corpus document into structured sections.
 * Documents use CRLF line endings and a fixed template:
 * title, update time, section/topic line, 摘要, 正文, then N pairs of
 * "<brief headline>\n| 来源：<url>".
 */
