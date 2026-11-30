/**
 * Unit tests for the strict configuration contract:
 * defaults, schema, alias normalization, bounds, JSON/file parsing and discovery.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_CONFIG,
  DEFAULT_CORPUS_LIMITS,
  DEFAULT_CONFIG_FILE,
  CONFIG_SCHEMA,
  CONFIG_KEY_ALIASES,
  CONFIG_FIELD_NAMES,
  CLI_OPTION_MAP,
  CONFIG_NAMING,
  REQUIRED_CONFIG_FIELDS,
  NUMERIC_CONFIG_FIELDS,
  schemaField,
  ConfigError,
  parseConfig,
  resolveConfig,
  parseConfigText,
  loadConfigFile,
  discoverConfig,
  wrapConfigError,
} from '../../src/config/index.mjs';
import { ERROR_CODES, ExternalIoError } from '../../src/errors/index.mjs';
import { assertErrorCode, withTempDir, writeFixture } from '../harness.mjs';
import {
  validConfigJson,
  minimalConfigJson,
  invalidJsonText,
  unknownKeyConfig,
  duplicateKeyConfig,
  badTypeConfig,
  zeroBoundConfig,
  unsafeIntegerConfig,
  emptyRequiredConfig,
  nonObjectConfig,
  expectedValidConfig,
} from '../fixtures/configs.mjs';

test('DEFAULT_CONFIG is frozen and matches schema defaults and naming rules', () => {
  assert.equal(Object.isFrozen(DEFAULT_CONFIG), true);
  assert.deepEqual(Object.keys(DEFAULT_CONFIG), [...CONFIG_FIELD_NAMES]);
  for (const [key, field] of Object.entries(CONFIG_SCHEMA)) {
    assert.equal(field.default, DEFAULT_CONFIG[key], `default mismatch for ${key}`);
  }
  assert.equal(DEFAULT_CONFIG.maxFiles, DEFAULT_CORPUS_LIMITS.maxFiles);
  assert.equal(DEFAULT_CONFIG.maxFileBytes, DEFAULT_CORPUS_LIMITS.maxFileBytes);
  assert.equal(DEFAULT_CONFIG.maxRecords, DEFAULT_CORPUS_LIMITS.maxRecords);
  assert.deepEqual([...REQUIRED_CONFIG_FIELDS], ['dir', 'out']);
  assert.equal(NUMERIC_CONFIG_FIELDS.length, 4);
  assert.equal(CONFIG_NAMING.configKeys, 'camelCase');
  assert.equal(CLI_OPTION_MAP['--max-files'], 'maxFiles');
  assert.equal(schemaField('maxFiles')?.min, 1);
  assert.equal(schemaField('nope'), null);
  assert.equal(CONFIG_KEY_ALIASES.output, 'out');
});
