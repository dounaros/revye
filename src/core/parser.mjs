/**
 * Parse a single corpus document into structured sections.
 * Documents use CRLF line endings and a fixed template:
 * title, update time, section/topic line, 摘要, 正文, then N pairs of
 * "<brief headline>\n| 来源：<url>".
 */
import {
  SECTION_PATTERN,
  SOURCE_PREFIX,
  UPDATE_TIME_PREFIX,
  EOF_MARKER,
  HEADER_LINE,
  SECTION_LABELS,
} from '../utils/constants.mjs';
import { readLabeledLine, splitLines } from '../utils/text.mjs';
import { CorpusError } from './errors.mjs';
import { ISSUE_CODES, createIssue } from '../contracts/issues.mjs';
import { createCorpusDocument, createSourceRecord } from '../contracts/index.mjs';

export function parseCorpusDocument(content, fileName = '<unnamed>') {
  if (typeof content !== 'string') {
    throw new TypeError('content must be a string');
  }
  if (content.length === 0) {
    throw new CorpusError(ISSUE_CODES.EMPTY_DOCUMENT, fileName, 'document is empty');
  }

  const lines = splitLines(content);
  const title = lines[HEADER_LINE.title]?.trim() ?? '';
  const updateTime = readLabeledLine(lines, HEADER_LINE.updateTime, UPDATE_TIME_PREFIX);
  const sectionLine = lines[HEADER_LINE.section]?.trim() ?? '';
  const sectionMatch = SECTION_PATTERN.exec(sectionLine);

  const abstractIndex = lines.indexOf(SECTION_LABELS.abstract);
  const bodyIndex = lines.indexOf(SECTION_LABELS.body);
  if (abstractIndex < 0 || bodyIndex < 0 || abstractIndex >= bodyIndex) {
    throw new CorpusError(ISSUE_CODES.MISSING_SECTIONS, fileName, 'expected 摘要 before 正文');
  }

  const endMarker = lines.indexOf(EOF_MARKER, bodyIndex + 1);
  const recordsStart = endMarker >= 0 ? endMarker + 1 : bodyIndex + 1;
  const { records, firstRecordLine } = parseSourceRecords(lines, recordsStart, fileName);

  return createCorpusDocument({
    fileName,
    title,
    updateTime,
    column: sectionMatch ? sectionMatch[1].trim() : '',
    topic: sectionMatch ? sectionMatch[2].trim() : '',
    articleLines: lines.slice(bodyIndex + 1, firstRecordLine),
    records,
    crlf: content.includes('\r\n'),
    lineCount: lines.length,
  });
}

function parseSourceRecords(lines, recordsStart, fileName) {
  const records = [];
  let headline = null;
  let firstRecordLine = lines.length;

  for (let i = recordsStart; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.startsWith(SOURCE_PREFIX)) {
      if (firstRecordLine === lines.length) firstRecordLine = i - 1;
      const url = line.slice(SOURCE_PREFIX.length).trim();
      if (headline === null) {
        throw new CorpusError(ISSUE_CODES.ORPHAN_SOURCE, fileName, `source at line ${i + 1} has no headline`);
      }
      records.push(createSourceRecord(headline, url, i + 1));
      headline = null;
      continue;
    }
    if (headline !== null) {
      throw new CorpusError(
        ISSUE_CODES.MALFORMED_RECORD,
        fileName,
        `headline at line ${i} is not followed by a ${SOURCE_PREFIX} line`,
      );
    }
    if (line.trim() !== '') {
      headline = line.trim();
    }
  }
  if (headline !== null) {
    throw new CorpusError(ISSUE_CODES.TRAILING_HEADLINE, fileName, `headline at line ${lines.length - 1} has no source`);
  }
  return { records, firstRecordLine };
}

export { createIssue };
