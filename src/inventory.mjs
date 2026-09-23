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
export function parseCorpusDocument(content, fileName = '<unnamed>') {
  if (typeof content !== 'string') {
    throw new TypeError('content must be a string');
  }
  if (content.length === 0) {
    throw new CorpusError('EMPTY_DOCUMENT', fileName, 'document is empty');
  }

  const normalized = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  if (lines[lines.length - 1] === '') {
    lines.pop();
  }

  const title = lines[0]?.trim() ?? '';
  const updateTime = readLabeledLine(lines, 2, '更新时间：');
  const sectionLine = lines[4]?.trim() ?? '';
  const sectionMatch = /^栏目：(.+?)　主题：(.+)$/.exec(sectionLine);

  const abstractIndex = lines.indexOf('摘要');
  const bodyIndex = lines.indexOf('正文');
  if (abstractIndex < 0 || bodyIndex < 0 || abstractIndex >= bodyIndex) {
    throw new CorpusError('MISSING_SECTIONS', fileName, 'expected 摘要 before 正文');
  }

  const endMarker = lines.indexOf('(完)', bodyIndex + 1);
  const recordsStart = endMarker >= 0 ? endMarker + 1 : bodyIndex + 1;

  const records = [];
  let headline = null;
  for (let i = recordsStart; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.startsWith(SOURCE_PREFIX)) {
      const url = line.slice(SOURCE_PREFIX.length).trim();
      if (headline === null) {
        throw new CorpusError('ORPHAN_SOURCE', fileName, `source at line ${i + 1} has no headline`);
      }
      records.push({ headline, url, line: i + 1 });
      headline = null;
      continue;
    }
    if (headline !== null) {
      throw new CorpusError(
        'MALFORMED_RECORD',
        fileName,
        `headline at line ${i} is not followed by a ${SOURCE_PREFIX} line`,
      );
    }
    if (line.trim() !== '') {
      headline = line.trim();
    }
  }
  if (headline !== null) {
    throw new CorpusError('TRAILING_HEADLINE', fileName, `headline at line ${lines.length - 1} has no source`);
  }

  return {
    fileName,
    title,
    updateTime,
    column: sectionMatch ? sectionMatch[1].trim() : '',
    topic: sectionMatch ? sectionMatch[2].trim() : '',
    articleLines: lines.slice(bodyIndex + 1, firstRecordLine(lines, recordsStart)),
    records,
    crlf: content.includes('\r\n'),
    lineCount: lines.length,
  };
}

function readLabeledLine(lines, index, label) {
  const line = lines[index]?.trim() ?? '';
  return line.startsWith(label) ? line.slice(label.length).trim() : '';
}

function firstRecordLine(lines, recordsStart) {
  const index = lines.findIndex((line, i) => i >= recordsStart && line.startsWith(SOURCE_PREFIX));
  return index === -1 ? lines.length : index - 1;
}

export class CorpusError extends Error {
  constructor(code, fileName, message) {
    super(`${fileName}: ${message}`);
    this.name = 'CorpusError';
    this.code = code;
    this.fileName = fileName;
  }
}

/** Validate a parsed document against the structural rules of the corpus. */
export function validateDocument(doc, limits = DEFAULT_CORPUS_LIMITS) {
  const issues = [];
  const add = (code, message, line) => issues.push({ code, file: doc.fileName, line, message });

  if (!doc.title) add('MISSING_TITLE', 'missing title', 1);
  if (!doc.updateTime) add('MISSING_UPDATE_TIME', 'missing 更新时间', 3);
  if (!doc.column || !doc.topic) add('MISSING_SECTION', 'missing 栏目/主题 line', 5);
  if (doc.records.length === 0) add('NO_RECORDS', 'document has no source records', null);
  if (doc.records.length > limits.maxRecords) {
    add('TOO_MANY_RECORDS', `expected at most ${limits.maxRecords} records`, null);
  }

  for (const record of doc.records) {
    if (!record.headline) add('EMPTY_HEADLINE', 'empty headline', record.line - 1);
    if (!GITHUB_URL_PATTERN.test(record.url)) {
      add('INVALID_SOURCE_URL', `unexpected source URL: ${record.url}`, record.line);
    }
  }
  return issues;
}

/** Inventory and validate a directory of corpus documents. */
