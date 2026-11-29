/**
 * Minimal reproducible corpus document fixtures.
 * `makeCorpusDocument` produces a CRLF or LF template with a controlled number
 * of well-formed "<headline>\n| 来源：<url>" record pairs.
 */
import { SOURCE_PREFIX, UPDATE_TIME_PREFIX, EOF_MARKER, SECTION_LABELS } from '../../src/utils/constants.mjs';

export const FIXTURE_TITLE = '示例标题';
export const FIXTURE_UPDATE_TIME = '09-24 2026-09-24 00:22(UTC+8)';
export const FIXTURE_COLUMN = 'AI Builders Digest';
export const FIXTURE_TOPIC = '示例主题';
export const FIXTURE_URL = 'https://github.com/org/repo/blob/main/doc-0.md';
export const FIXTURE_FILE = 'aflou-43451.md';

/** Build a minimal valid corpus document string. */
export function makeCorpusDocument({
  title = FIXTURE_TITLE,
  updateTime = FIXTURE_UPDATE_TIME,
  column = FIXTURE_COLUMN,
  topic = FIXTURE_TOPIC,
  records = 1,
  crlf = true,
  includeAbstract = true,
  includeBody = true,
  includeEof = true,
  url = FIXTURE_URL,
} = {}) {
  const lines = [
    title,
    '',
    `${UPDATE_TIME_PREFIX}${updateTime}`,
    '',
    `栏目：${column}　主题：${topic}`,
    '',
  ];
  if (includeAbstract) lines.push(SECTION_LABELS.abstract, '摘要内容。', '');
  if (includeBody) lines.push(SECTION_LABELS.body, '正文内容。', '');
  if (includeEof) lines.push(EOF_MARKER);
  for (let i = 0; i < records; i += 1) {
    lines.push('', `简报标题 ${i + 1}`, `${SOURCE_PREFIX}${i === 0 ? url : `${url.replace(/doc-0\.md$/, `doc-${i}.md`)}`}`);
  }
  return lines.join(crlf ? '\r\n' : '\n') + (crlf ? '\r\n' : '\n');
}

/** Build a minimal CorpusDocument object without parsing text. */
export function makeCorpusDocumentObject(overrides = {}) {
  return {
    fileName: FIXTURE_FILE,
    title: FIXTURE_TITLE,
    updateTime: FIXTURE_UPDATE_TIME,
    column: FIXTURE_COLUMN,
    topic: FIXTURE_TOPIC,
    articleLines: ['正文内容。'],
    records: [{ headline: '简报标题 1', url: FIXTURE_URL, line: 16 }],
    crlf: true,
    lineCount: 16,
    ...overrides,
  };
}

/** Parsing failure fixtures paired with their expected canonical error code. */
export const PARSE_ERROR_FIXTURES = Object.freeze({
  EMPTY_DOCUMENT: '',
  MISSING_SECTIONS: '标题\r\n\r\n正文\r\n内容\r\n',
  ORPHAN_SOURCE: makeCorpusDocument({ records: 1 }).replace(/\r\n简报标题 1\r\n/, '\r\n'),
  MALFORMED_RECORD: makeCorpusDocument({ records: 1 }).replace(SOURCE_PREFIX, '无来源标记：'),
  TRAILING_HEADLINE: `${makeCorpusDocument({ records: 0 }).trimEnd()}\r\n\r\n孤立标题\r\n`,
});
