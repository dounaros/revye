/**
 * Strict configuration parser: validates format, types, required fields,
 * aliases and numeric bounds before returning a complete frozen Config.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { DEFAULT_CONFIG, DEFAULT_CONFIG_FILE, DEFAULT_ENCODING } from './defaults.mjs';
import { CONFIG_SCHEMA, CONFIG_KEY_ALIASES, schemaField } from './schema.mjs';
import { ConfigError, ExternalIoError, ERROR_CODES, toRevyeError } from '../errors/index.mjs';

export { ConfigError };

/** Validate a raw JSON object and return a complete normalized configuration. */
export function parseConfig(raw, base = {}) {
  if (raw === null || raw === undefined) {
    return resolveConfig(base);
  }
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    throw new ConfigError(ERROR_CODES.CONFIG_FORMAT, 'configuration must be a JSON object');
  }

  const values = {};
  for (const [key, value] of Object.entries(raw)) {
    const canonical = Object.hasOwn(CONFIG_KEY_ALIASES, key) ? CONFIG_KEY_ALIASES[key] : key;
    if (!schemaField(canonical)) {
      throw new ConfigError(ERROR_CODES.UNKNOWN_CONFIG_KEY, `unknown configuration key "${key}"`, key, { cause: undefined });
    }
    if (Object.hasOwn(values, canonical)) {
      throw new ConfigError(ERROR_CODES.DUPLICATE_CONFIG_KEY, `duplicate configuration key "${canonical}"`, canonical, { cause: undefined });
    }
    if (value === undefined) continue;
    values[canonical] = validateField(canonical, value);
  }

  return resolveConfig({ ...base, ...values });
}

/** Merge partial overrides with defaults and validate the resulting contract. */
export function resolveConfig(overrides = {}) {
  if (overrides === null || typeof overrides !== 'object' || Array.isArray(overrides)) {
    throw new ConfigError(ERROR_CODES.CONFIG_FORMAT, 'configuration overrides must be an object');
  }
  const resolved = {};
  for (const [key, field] of Object.entries(CONFIG_SCHEMA)) {
    const raw = Object.hasOwn(overrides, key) ? overrides[key] : field.default;
    resolved[key] = validateField(key, raw);
    if (field.required && typeof resolved[key] === 'string' && resolved[key].trim() === '') {
      throw new ConfigError(
        ERROR_CODES.MISSING_REQUIRED_CONFIG,
        `"${key}" is required and must be a non-empty string`,
        key,
      );
    }
  }
  return Object.freeze(resolved);
}

/** Parse a JSON configuration string with explicit format and type errors. */
export function parseConfigText(text, base = {}) {
  if (typeof text !== 'string') {
    throw new ConfigError(
      ERROR_CODES.INVALID_CONFIG_JSON,
      'configuration text must be a string',
      null,
      { value: text },
    );
  }
  if (text.trim() === '') {
    return parseConfig({}, base);
  }
  let raw;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    throw new ConfigError(
      ERROR_CODES.INVALID_CONFIG_JSON,
      `invalid JSON configuration: ${error.message}`,
      null,
      { cause: error },
    );
  }
  return parseConfig(raw, base);
}

/** Read and parse a JSON configuration file from disk. */
export async function loadConfigFile(filePath, base = {}) {
  if (typeof filePath !== 'string' || filePath.trim() === '') {
    throw new ConfigError(ERROR_CODES.MISSING_CONFIG_PATH, 'config file path must be a non-empty string');
  }
  const resolvedPath = path.resolve(filePath);
  let text;
  try {
    text = await fs.readFile(resolvedPath, DEFAULT_ENCODING);
  } catch (error) {
    throw new ExternalIoError(
      ERROR_CODES.CONFIG_READ_FAILED,
      `cannot read config "${filePath}"`,
      resolvedPath,
      error,
    );
  }
  return parseConfigText(text, base);
}

/** Probe a directory for the default config file; return defaults when absent. */
export async function discoverConfig(dir = DEFAULT_CONFIG.dir, fileName = DEFAULT_CONFIG_FILE) {
  if (typeof dir !== 'string' || dir.trim() === '') {
    throw new ConfigError(ERROR_CODES.MISSING_REQUIRED_CONFIG, '"dir" must be a non-empty string', 'dir');
  }
  if (typeof fileName !== 'string' || fileName.trim() === '') {
    throw new ConfigError(ERROR_CODES.MISSING_REQUIRED_CONFIG, '"fileName" must be a non-empty string', 'fileName');
  }
  const candidate = path.join(dir, fileName);
  try {
    await fs.access(candidate);
  } catch (error) {
    if (error?.code === 'ENOENT') {
      return resolveConfig({ dir });
    }
    throw new ExternalIoError(
      ERROR_CODES.CONFIG_READ_FAILED,
      `cannot access config "${candidate}"`,
      candidate,
      error,
    );
  }
  return loadConfigFile(candidate, { dir });
}

function validateField(key, value) {
  const field = CONFIG_SCHEMA[key];
  if (field.type === 'string') {
    if (typeof value !== 'string') {
      throw new ConfigError(ERROR_CODES.INVALID_CONFIG_TYPE, `"${key}" must be a string`, key, { value });
    }
    return value.trim();
  }
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < field.min) {
    throw new ConfigError(
      ERROR_CODES.INVALID_CONFIG_TYPE,
      `"${key}" must be an integer >= ${field.min}`,
      key,
      { value },
    );
  }
  return value;
}

/** Convert arbitrary caught config errors into a typed ConfigError. */
export function wrapConfigError(error, code = ERROR_CODES.CONFIG_FORMAT) {
  const typed = toRevyeError(error, code);
  if (typed instanceof ConfigError) return typed;
  return new ConfigError(typed.code, typed.message, typed.field ?? null, { cause: error });
}
