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

