/** Directory inventory: scan, parse, validate and summarize a corpus. */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { DEFAULT_ENCODING, MISSING_TIME_LABEL, resolveConfig } from '../config/index.mjs';
import { CORPUS_FILE_PATTERN } from '../utils/constants.mjs';
import { CorpusError } from './errors.mjs';
import { parseCorpusDocument } from './parser.mjs';
import { resolveLimits, validateDocument } from './validator.mjs';
import { ISSUE_CODES, createIssue } from '../contracts/issues.mjs';
import { createInventoryReport, accumulateDocument, summarizeReport } from '../contracts/index.mjs';

export async function inventoryCorpus(dir, options = {}) {
  if (typeof dir !== 'string' || dir.trim() === '') {
    throw new TypeError('dir must be a non-empty string');
  }
  const config = resolveConfig(options.config ?? {});
  const limits = resolveLimits(options.limits ?? {
    maxFiles: config.maxFiles,
    maxFileBytes: config.maxFileBytes,
    maxRecords: config.maxRecords,
  });
  const resolved = path.resolve(dir);
  const entries = await fs.readdir(resolved, { withFileTypes: true });
  const files = entries
    .filter((e) => e.isFile())
    .map((e) => e.name)
    .sort();

  if (files.length > limits.maxFiles) {
    throw new CorpusError(
      ISSUE_CODES.TOO_MANY_FILES,
      resolved,
      `file count ${files.length} exceeds ${limits.maxFiles}`,
    );
  }

  const report = {
    directory: resolved,
    fileCount: files.length,
    corpusFileCount: 0,
    nonCorpusFiles: [],
    totalBytes: 0,
    recordCount: 0,
    crlfCount: 0,
    updates: {},
    titles: new Set(),
    headlines: new Set(),
    urls: new Set(),
    issues: [],
    files: [],
  };

  for (const name of files) {
    const fullPath = path.join(resolved, name);
    const raw = await fs.readFile(fullPath, 'utf8');
    const bytes = Buffer.byteLength(raw, 'utf8');
    report.totalBytes += bytes;
    if (bytes > limits.maxFileBytes) {
      report.issues.push({ code: 'FILE_TOO_LARGE', file: name, line: null, message: `${bytes} bytes` });
    }
    if (!name.endsWith('.md')) {
      continue;
    }
    if (!CORPUS_FILE_PATTERN.test(name)) {
      report.nonCorpusFiles.push(name);
      continue;
    }
    report.corpusFileCount += 1;

    let doc;
    try {
      doc = parseCorpusDocument(raw, name);
    } catch (error) {
      if (error instanceof CorpusError) {
        report.issues.push({ code: error.code, file: name, line: null, message: error.message });
        continue;
      }
      throw error;
    }

    report.files.push(doc);
    report.recordCount += doc.records.length;
    if (doc.crlf) report.crlfCount += 1;
    report.titles.add(doc.title);
    const timeKey = doc.updateTime || '(missing)';
    report.updates[timeKey] = (report.updates[timeKey] || 0) + 1;
    for (const record of doc.records) {
      report.headlines.add(record.headline);
      report.urls.add(record.url);
    }
    report.issues.push(...validateDocument(doc, limits));
  }

  return report;
}

/** Convert an inventory report into a JSON-serializable summary. */
export function summarizeReport(report) {
  return {
    directory: report.directory,
    fileCount: report.fileCount,
    corpusFileCount: report.corpusFileCount,
    nonCorpusFiles: report.nonCorpusFiles,
    totalBytes: report.totalBytes,
    recordCount: report.recordCount,
    crlfCount: report.crlfCount,
    distinctTitles: report.titles.size,
    distinctHeadlines: report.headlines.size,
    distinctUrls: report.urls.size,
    updates: Object.fromEntries(
      Object.entries(report.updates).sort((a, b) => a[0].localeCompare(b[0])),
    ),
    issueCount: report.issues.length,
    issues: report.issues.slice(0, 50),
  };
}
