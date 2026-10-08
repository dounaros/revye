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

test('parseCorpusDocument detects malformed record pairs', () => {
  const broken = makeDocument({ records: 1 }).replace(
    '| 来源：https://github.com/org/repo/blob/main/doc-0.md',
    '无来源标记',
  );
  assert.throws(() => parseCorpusDocument(broken, 'malformed.md'), (e) => e instanceof CorpusError && e.code === 'MALFORMED_RECORD');
});

test('validateDocument reports invalid source URLs and missing metadata', () => {
  const doc = parseCorpusDocument(makeDocument({ records: 1, title: '', updateTime: '' }), 'bad.md');
  doc.records[0].url = 'https://example.com/not-github';
  const issues = validateDocument(doc);
  assert.deepEqual(issues.map((i) => i.code), ['MISSING_TITLE', 'MISSING_UPDATE_TIME', 'INVALID_SOURCE_URL']);
});

test('validateDocument enforces record limits', () => {
  const doc = parseCorpusDocument(makeDocument({ records: 2 }), 'limits.md');
  const issues = validateDocument(doc, { ...DEFAULT_CORPUS_LIMITS, maxRecords: 1 });
  assert.equal(issues.some((i) => i.code === 'TOO_MANY_RECORDS'), true);
});

test('inventoryCorpus summarizes valid directory', async () => {
  await withTempDir(async (dir) => {
    await fs.writeFile(path.join(dir, 'aflou-43451.md'), makeDocument({ records: 2 }), 'utf8');
    await fs.writeFile(path.join(dir, 'aggyz-62441.md'), makeDocument({ records: 1, updateTime: '09-24 2026-09-24 00:23(UTC+8)' }), 'utf8');
    await fs.writeFile(path.join(dir, 'README.md'), '# readme\n', 'utf8');
    const report = await inventoryCorpus(dir);
    const summary = summarizeReport(report);
    assert.equal(summary.fileCount, 3);
    assert.equal(summary.corpusFileCount, 2);
    assert.deepEqual(summary.nonCorpusFiles, ['README.md']);
    assert.equal(summary.recordCount, 3);
    assert.equal(summary.crlfCount, 2);
    assert.equal(summary.issueCount, 0);
    assert.equal(summary.distinctHeadlines, 3);
    assert.equal(summary.distinctUrls, 3);
    assert.deepEqual(summary.updates, {
      '09-24 2026-09-24 00:22(UTC+8)': 1,
      '09-24 2026-09-24 00:23(UTC+8)': 1,
    });
  });
});

test('inventoryCorpus collects parse errors without aborting', async () => {
  await withTempDir(async (dir) => {
    await fs.writeFile(path.join(dir, 'aflou-43451.md'), makeDocument({ records: 1 }), 'utf8');
    await fs.writeFile(path.join(dir, 'aggyz-62441.md'), 'broken', 'utf8');
    const summary = summarizeReport(await inventoryCorpus(dir));
    assert.equal(summary.corpusFileCount, 1);
    assert.equal(summary.issueCount, 1);
    assert.equal(summary.issues[0].code, 'MISSING_SECTIONS');
  });
});

test('inventoryCorpus enforces maxFiles and directory validation', async () => {
  await assert.rejects(() => inventoryCorpus(''), TypeError);
  await withTempDir(async (dir) => {
    await fs.writeFile(path.join(dir, 'aflou-43451.md'), makeDocument({ records: 0 }), 'utf8');
    await assert.rejects(
      () => inventoryCorpus(dir, { limits: { maxFiles: 0 } }),
      (e) => e instanceof CorpusError && e.code === 'TOO_MANY_FILES',
    );
  });
});
