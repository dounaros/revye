import test from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  CORPUS_FILE_PATTERN,
  DEFAULT_CORPUS_LIMITS,
  CorpusError,
  parseCorpusDocument,
  validateDocument,
  inventoryCorpus,
  summarizeReport,
} from '../src/inventory.mjs';

function makeDocument({ records = 2, crlf = true, updateTime = '09-24 2026-09-24 00:22(UTC+8)', title = '示例标题' } = {}) {
  const lines = [
    title,
    '',
    `更新时间：${updateTime}`,
    '',
    '栏目：AI Builders Digest　主题：示例标题',
    '',
    '摘要',
    '摘要内容。',
    '',
    '正文',
    '正文第一段。',
    '',
    '(完)',
  ];
  for (let i = 0; i < records; i += 1) {
    lines.push('', `简报标题 ${i + 1}`, `| 来源：https://github.com/org/repo/blob/main/doc-${i}.md`);
  }
  return lines.join(crlf ? '\r\n' : '\n') + (crlf ? '\r\n' : '\n');
}

async function withTempDir(fn) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'revye-test-'));
  try {
    return await fn(dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

test('CORPUS_FILE_PATTERN matches baseline names only', () => {
  assert.equal(CORPUS_FILE_PATTERN.test('aflou-43451.md'), true);
  assert.equal(CORPUS_FILE_PATTERN.test('README.md'), false);
  assert.equal(CORPUS_FILE_PATTERN.test('abc-12345.md'), false);
  assert.equal(CORPUS_FILE_PATTERN.test('abcde-1234.md'), false);
  assert.equal(CORPUS_FILE_PATTERN.test('ABCDE-12345.md'), false);
});

test('parseCorpusDocument extracts metadata and records', () => {
  const doc = parseCorpusDocument(makeDocument({ records: 3 }), 'aflou-43451.md');
  assert.equal(doc.title, '示例标题');
  assert.equal(doc.updateTime, '09-24 2026-09-24 00:22(UTC+8)');
  assert.equal(doc.column, 'AI Builders Digest');
  assert.equal(doc.topic, '示例标题');
  assert.equal(doc.crlf, true);
  assert.equal(doc.records.length, 3);
  assert.equal(doc.records[0].headline, '简报标题 1');
  assert.equal(doc.records[0].url, 'https://github.com/org/repo/blob/main/doc-0.md');
  assert.deepEqual(validateDocument(doc), []);
});

test('parseCorpusDocument rejects empty and non-string input', () => {
  assert.throws(() => parseCorpusDocument('', 'empty.md'), (e) => e instanceof CorpusError && e.code === 'EMPTY_DOCUMENT');
  assert.throws(() => parseCorpusDocument(null), TypeError);
});

test('parseCorpusDocument rejects missing sections', () => {
  const broken = '标题\r\n\r\n正文\r\n内容\r\n';
  assert.throws(() => parseCorpusDocument(broken, 'broken.md'), (e) => e instanceof CorpusError && e.code === 'MISSING_SECTIONS');
});

test('parseCorpusDocument detects orphan source lines', () => {
  const lines = makeDocument({ records: 1 }).split(/\r?\n/);
  lines.splice(lines.length - 3, 1);
  assert.throws(() => parseCorpusDocument(lines.join('\r\n'), 'orphan.md'), (e) => e instanceof CorpusError && e.code === 'ORPHAN_SOURCE');
});

test('parseCorpusDocument detects trailing headline without source', () => {
  const broken = makeDocument({ records: 0 }).replace('(完)', '(完)\r\n\r\n孤立标题');
  assert.throws(() => parseCorpusDocument(broken, 'trailing.md'), (e) => e instanceof CorpusError && e.code === 'TRAILING_HEADLINE');
});
