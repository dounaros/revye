/** Ownership rules and repository map rendering (domain layer). */
import { escapeMarkdownCell } from '../utils/text.mjs';

export const OWNERSHIP_TABLE = [
  { path: 'src/', role: 'Layered entry points (entry/), domain logic (core/) and shared helpers (utils/)', status: 'active' },
  { path: 'tests/', role: 'Unit tests for parsing, validation, inventory, CLI and utilities', status: 'active' },
  { path: 'docs/', role: 'Repository map, ownership rules and maintenance conventions', status: 'active' },
  { path: 'README.md', role: 'Quick start, module architecture and contribution guide', status: 'active' },
  { path: 'CHANGELOG.md', role: 'Chronological, versioned change records', status: 'active' },
  { path: '<id>-<id>.md', role: 'Archived flat article corpus (500 files, immutable baseline)', status: 'frozen' },
];

