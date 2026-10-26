#!/usr/bin/env node
/** CLI entry point: argument parsing, command dispatch and process I/O. */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_MAP_OUTPUT,
  inventoryCorpus,
  summarizeReport,
  renderRepositoryMap,
  errorCode,
} from '../core/index.mjs';
import { resolveIo, writeLines } from '../utils/io.mjs';

export const USAGE = `Usage: node src/cli.mjs <command> [options]

Commands:
  inventory [--dir <path>]   Print a JSON inventory summary of the corpus
  validate  [--dir <path>]   Validate corpus structure; exit 1 on issues
  map       [--dir <path>] [--out <file>]   Render the repository map document

Defaults: --dir=. --out=${DEFAULT_MAP_OUTPUT}
`;

export const COMMANDS = Object.freeze(['inventory', 'validate', 'map']);

export function parseCliArgs(argv = []) {
  const command = argv[0];
  if (!command || command === '--help' || command === '-h') {
    return { command: command ? 'help' : 'none' };
  }
  if (!COMMANDS.includes(command)) {
    return { error: `unknown command "${command}"` };
  }

  let dir = '.';
  let out = DEFAULT_MAP_OUTPUT;
  for (let i = 1; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dir' || arg === '--out') {
      const value = argv[i + 1];
      if (!value || value.startsWith('--')) {
        return { error: `${arg} requires a value` };
      }
      if (arg === '--dir') dir = value;
      else out = value;
      i += 1;
    } else {
      return { error: `unknown argument "${arg}"` };
    }
  }
  return { command, dir, out };
}

export async function runCli(argv = process.argv.slice(2), io) {
  const { stdout, stderr } = resolveIo(io);
  const parsed = parseCliArgs(argv);
  if (parsed.error) {
    writeLines(stderr, [`Error: ${parsed.error}`, USAGE.trimEnd()]);
    return 2;
  }
  if (parsed.command === 'help') {
    stdout.write(USAGE);
    return 0;
  }
  if (parsed.command === 'none') {
    stdout.write(USAGE);
    return 1;
  }

  try {
    const report = await inventoryCorpus(parsed.dir);
    const summary = summarizeReport(report);
    if (parsed.command === 'inventory') {
      stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
      return 0;
    }
    if (parsed.command === 'validate') {
      if (report.issues.length > 0) {
        writeLines(stderr, [
          `Validation failed with ${report.issues.length} issue(s):`,
          ...report.issues.slice(0, 50).map((issue) => `  [${issue.code}] ${issue.file}: ${issue.message}`),
        ]);
        return 1;
      }
      stdout.write(`Validation OK: ${report.corpusFileCount} corpus files, ${report.recordCount} records\n`);
      return 0;
    }

    const target = path.resolve(parsed.out);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, renderRepositoryMap(summary), 'utf8');
    stdout.write(`Repository map written to ${target}\n`);
    return 0;
  } catch (error) {
    writeLines(stderr, [`Error [${errorCode(error)}]: ${error.message}`]);
    return 1;
  }
}

export function isDirectInvocation(moduleUrl, argv1 = process.argv[1]) {
  if (!argv1) return false;
  return path.resolve(argv1) === path.resolve(fileURLToPath(moduleUrl));
}

if (isDirectInvocation(import.meta.url)) {
  process.exitCode = await runCli();
}
