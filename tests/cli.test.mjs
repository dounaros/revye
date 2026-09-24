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
