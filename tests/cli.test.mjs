import test from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { OWNERSHIP_TABLE, renderRepositoryMap, runCli } from '../src/cli.mjs';

function makeDocument() {
  return [
    '示例标题',
    '',
    '更新时间：09-24 2026-09-24 00:22(UTC+8)',
    '',
    '栏目：AI Builders Digest　主题：示例标题',
    '',
    '摘要',
    '摘要。',
    '',
    '正文',
    '正文。',
    '',
    '(完)',
    '',
    '简报标题',
    '| 来源：https://github.com/org/repo/blob/main/doc.md',
    '',
  ].join('\r\n');
}

async function withTempDir(fn) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'revye-cli-'));
  try {
    return await fn(dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

function captureIo() {
  const stdout = [];
  const stderr = [];
  return {
    stdout,
    stderr,
    io: {
      stdout: { write: (s) => { stdout.push(s); return true; } },
      stderr: { write: (s) => { stderr.push(s); return true; } },
    },
  };
}

test('renderRepositoryMap includes baseline metrics and ownership rows', () => {
  const summary = {
    fileCount: 3,
    corpusFileCount: 2,
    nonCorpusFiles: ['README.md'],
    totalBytes: 1234,
    recordCount: 42,
    crlfCount: 2,
    distinctTitles: 1,
    distinctHeadlines: 42,
    distinctUrls: 42,
    updates: { '09-24 2026-09-24 00:22(UTC+8)': 2 },
    issueCount: 0,
  };
  const map = renderRepositoryMap(summary);
  assert.match(map, /^# 仓库地图与文件归属说明/);
  assert.match(map, /\| 根目录 Markdown 文件数 \| 3 \|/);
  assert.match(map, /\| 来源记录总数（\| 来源： 行） \| 42 \|/);
  for (const row of OWNERSHIP_TABLE) {
    assert.ok(map.includes(`\`${row.path}\``), `missing ownership row ${row.path}`);
  }
  assert.match(map, /09-24 2026-09-24 00:22\(UTC\+8\)/);
});

test('runCli inventory returns JSON summary', async () => {
  await withTempDir(async (dir) => {
    await fs.writeFile(path.join(dir, 'aflou-43451.md'), makeDocument(), 'utf8');
    const { stdout, stderr, io } = captureIo();
    const code = await runCli(['inventory', '--dir', dir], io);
    assert.equal(code, 0);
    assert.equal(stderr.join(''), '');
    const parsed = JSON.parse(stdout.join(''));
    assert.equal(parsed.corpusFileCount, 1);
    assert.equal(parsed.recordCount, 1);
  });
});

test('runCli validate succeeds on clean corpus and fails on broken corpus', async () => {
  await withTempDir(async (dir) => {
    await fs.writeFile(path.join(dir, 'aflou-43451.md'), makeDocument(), 'utf8');
    const ok = captureIo();
    assert.equal(await runCli(['validate', '--dir', dir], ok.io), 0);
    assert.match(ok.stdout.join(''), /Validation OK/);

    await fs.writeFile(path.join(dir, 'aggyz-62441.md'), 'broken', 'utf8');
    const bad = captureIo();
    assert.equal(await runCli(['validate', '--dir', dir], bad.io), 1);
    assert.match(bad.stderr.join(''), /MISSING_SECTIONS/);
  });
});

test('runCli map writes repository map to requested output', async () => {
  await withTempDir(async (dir) => {
    await fs.writeFile(path.join(dir, 'aflou-43451.md'), makeDocument(), 'utf8');
    const out = path.join(dir, 'docs', 'REPOSITORY_MAP.md');
    const { io } = captureIo();
    assert.equal(await runCli(['map', '--dir', dir, '--out', out], io), 0);
    const written = await fs.readFile(out, 'utf8');
    assert.match(written, /# 仓库地图与文件归属说明/);
    assert.match(written, /\| 语料总字节数 \|/);
  });
});

test('runCli rejects unknown commands and missing option values', async () => {
  const a = captureIo();
  assert.equal(await runCli(['unknown'], a.io), 2);
  assert.match(a.stderr.join(''), /unknown command/);
  const b = captureIo();
  assert.equal(await runCli(['inventory', '--dir'], b.io), 2);
  assert.match(b.stderr.join(''), /requires a value/);
});
