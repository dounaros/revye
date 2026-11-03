/** Public configuration contract barrel. */
export {
  DEFAULT_DIR,
  DEFAULT_MAP_OUTPUT,
  DEFAULT_CONFIG_FILE,
  DEFAULT_ENCODING,
  MAX_ISSUES_DISPLAY,
  MISSING_TIME_LABEL,
  DEFAULT_CORPUS_LIMITS,
  DEFAULT_CONFIG,
  CONFIG_FIELD_NAMES,
  CLI_OPTION_MAP,
  CONFIG_NAMING,
} from './defaults.mjs';
export {
  CONFIG_FIELD_TYPES,
  REQUIRED_CONFIG_FIELDS,
  NUMERIC_CONFIG_FIELDS,
  CONFIG_SCHEMA,
  CONFIG_KEY_ALIASES,
  schemaField,
} from './schema.mjs';
export {
  ConfigError,
  parseConfig,
  resolveConfig,
  parseConfigText,
  loadConfigFile,
  discoverConfig,
  wrapConfigError,
} from './parse.mjs';
