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
