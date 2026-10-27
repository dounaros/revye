/**
 * Configuration field schema: single source of truth for types, bounds,
 * required flags and canonical camelCase names.
 */
import { DEFAULT_CONFIG, CONFIG_FIELD_NAMES } from './defaults.mjs';

export const CONFIG_FIELD_TYPES = Object.freeze({
  dir: 'string',
  out: 'string',
  maxFiles: 'positiveInteger',
  maxFileBytes: 'positiveInteger',
  maxRecords: 'positiveInteger',
  maxIssues: 'positiveInteger',
});

export const REQUIRED_CONFIG_FIELDS = Object.freeze(
  CONFIG_FIELD_NAMES.filter((name) => CONFIG_FIELD_TYPES[name] === 'string'),
);

export const NUMERIC_CONFIG_FIELDS = Object.freeze(
  CONFIG_FIELD_NAMES.filter((name) => CONFIG_FIELD_TYPES[name] === 'positiveInteger'),
);

export const CONFIG_SCHEMA = Object.freeze({
  dir: { type: 'string', required: true, default: DEFAULT_CONFIG.dir, description: 'Corpus directory to scan' },
  out: { type: 'string', required: true, default: DEFAULT_CONFIG.out, description: 'Repository map output path' },
  maxFiles: { type: 'positiveInteger', required: false, default: DEFAULT_CONFIG.maxFiles, min: 1, description: 'Maximum directory entries' },
  maxFileBytes: { type: 'positiveInteger', required: false, default: DEFAULT_CONFIG.maxFileBytes, min: 1, description: 'Maximum bytes per file' },
  maxRecords: { type: 'positiveInteger', required: false, default: DEFAULT_CONFIG.maxRecords, min: 1, description: 'Maximum source records per document' },
  maxIssues: { type: 'positiveInteger', required: false, default: DEFAULT_CONFIG.maxIssues, min: 1, description: 'Maximum issues displayed in reports' },
});

/** Aliases accepted in JSON config files to bridge legacy snake_case keys. */
export const CONFIG_KEY_ALIASES = Object.freeze({
  max_files: 'maxFiles',
  max_file_bytes: 'maxFileBytes',
  max_records: 'maxRecords',
  max_issues: 'maxIssues',
  output: 'out',
  directory: 'dir',
});

export function schemaField(key) {
  return Object.hasOwn(CONFIG_SCHEMA, key) ? CONFIG_SCHEMA[key] : null;
}
