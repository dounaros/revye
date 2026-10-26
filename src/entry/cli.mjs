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
