#!/usr/bin/env node
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { inventoryCorpus, summarizeReport, CorpusError } from './inventory.mjs';

export const OWNERSHIP_TABLE = [
  { path: 'src/', role: 'Corpus parsing, validation, inventory and CLI entry points', status: 'active' },
  { path: 'tests/', role: 'Unit tests for parsing, validation and CLI behavior', status: 'active' },
  { path: 'docs/', role: 'Repository map, ownership rules and maintenance conventions', status: 'active' },
  { path: 'README.md', role: 'Quick start, directory structure and contribution guide', status: 'active' },
  { path: 'CHANGELOG.md', role: 'Chronological, versioned change records', status: 'active' },
  { path: '<id>-<id>.md', role: 'Archived flat article corpus (500 files, immutable baseline)', status: 'frozen' },
];

const USAGE = `Usage: node src/cli.mjs <command> [options]

Commands:
  inventory [--dir <path>]   Print a JSON inventory summary of the corpus
  validate  [--dir <path>]   Validate corpus structure; exit 1 on issues
  map       [--dir <path>] [--out <file>]   Render the repository map document

Defaults: --dir=. --out=docs/REPOSITORY_MAP.md
`;

export function renderRepositoryMap(summary, ownership = OWNERSHIP_TABLE) {
  const lines = [
    '# 仓库地图与文件归属说明',
    '',
    '> 由 `node src/cli.mjs map` 基于当前工作区盘点生成；本文是仓库结构的唯一权威说明。',
    '',
    '## 1. 盘点基线',
    '',
    '| 指标 | 数值 |',
    '| --- | --- |',
    `| 根目录 Markdown 文件数 | ${summary.fileCount} |`,
    `| 符合 \`<id>-<id>.md\` 命名的语料文件数 | ${summary.corpusFileCount} |`,
    `| 非语料 Markdown 文件数 | ${summary.nonCorpusFiles.length} |`,
    `| 语料总字节数 | ${summary.totalBytes} |`,
    `| 来源记录总数（\`| 来源：\` 行） | ${summary.recordCount} |`,
    `| CRLF 换行文件数 | ${summary.crlfCount} |`,
    `| 不同文章标题数 | ${summary.distinctTitles} |`,
    `| 不同简报标题数 | ${summary.distinctHeadlines} |`,
    `| 不同来源 URL 数 | ${summary.distinctUrls} |`,
    `| 校验问题数 | ${summary.issueCount} |`,
    '',
    '## 2. 目录与文件归属',
    '',
    '| 路径 | 职责 | 状态 |',
    '| --- | --- | --- |',
    ...ownership.map((row) => `| \`${row.path}\` | ${row.role} | ${row.status} |`),
    '',
    '## 3. 语料文件归属规则',
    '',
    '- 根目录 500 个五字母 + 连字符 + 五位数字命名的 `.md` 文件为冻结基线语料（`frozen`），仅保留历史归档用途。',
    '- 语料文件采用统一模板：标题、更新时间、栏目/主题、`摘要`、`正文`，以及每篇由简报标题与 `| 来源：<GitHub URL>` 构成的记录对。',
    '- 新增说明、设计文档、数据字典统一放入 `docs/`；不再在根目录新增散落的说明性 Markdown 文件。',
    '- 重复或过期的说明合并至 `docs/` 中的权威文档，合并后删除旧文件，避免同一主题多处维护。',
    '',
    '## 4. 更新时间分布',
    '',
    '| 更新时间 | 文件数 |',
    '| --- | --- |',
    ...Object.entries(summary.updates).map(([time, count]) => `| ${time} | ${count} |`),
    '',
    '## 5. 维护约定',
    '',
    '- 修改代码逻辑后运行 `npm test`，保证解析与边界校验行为稳定。',
    '- 运行 `npm run validate` 确认语料基线无结构性问题。',
    '- 调整目录归属或基线统计后重新执行 `npm run map` 更新本文件，并在 `CHANGELOG.md` 记录变更。',
    '',
  ];
  return lines.join('\n');
}
