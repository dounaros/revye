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
