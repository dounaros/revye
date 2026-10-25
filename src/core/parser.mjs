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
} from '../utils/constants.mjs';
import { readLabeledLine, splitLines } from '../utils/text.mjs';
import { CorpusError } from './errors.mjs';

export function parseCorpusDocument(content, fileName = '<unnamed>') {
  if (typeof content !== 'string') {
    throw new TypeError('content must be a string');
  }
  if (content.length === 0) {
    throw new CorpusError('EMPTY_DOCUMENT', fileName, 'document is empty');
  }

  const lines = splitLines(content);
  const title = lines[0]?.trim() ?? '';
  const updateTime = readLabeledLine(lines, 2, UPDATE_TIME_PREFIX);
  const sectionLine = lines[4]?.trim() ?? '';
  const sectionMatch = SECTION_PATTERN.exec(sectionLine);

  const abstractIndex = lines.indexOf('摘要');
  const bodyIndex = lines.indexOf('正文');
  if (abstractIndex < 0 || bodyIndex < 0 || abstractIndex >= bodyIndex) {
    throw new CorpusError('MISSING_SECTIONS', fileName, 'expected 摘要 before 正文');
  }

  const endMarker = lines.indexOf(EOF_MARKER, bodyIndex + 1);
  const recordsStart = endMarker >= 0 ? endMarker + 1 : bodyIndex + 1;
  const { records, firstRecordLine } = parseSourceRecords(lines, recordsStart, fileName);

  return {
    fileName,
    title,
    updateTime,
    column: sectionMatch ? sectionMatch[1].trim() : '',
    topic: sectionMatch ? sectionMatch[2].trim() : '',
    articleLines: lines.slice(bodyIndex + 1, firstRecordLine),
    records,
    crlf: content.includes('\r\n'),
    lineCount: lines.length,
  };
}
