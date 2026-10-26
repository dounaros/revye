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
