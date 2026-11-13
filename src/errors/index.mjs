/** Unified error-code and typed-error barrel. */
export { ERROR_CATEGORIES, ERROR_CODE_CATALOG, ERROR_CODES, isKnownErrorCode, errorCodeInfo } from './codes.mjs';
export {
  RevyeError,
  ConfigError,
  CorpusError,
  InputError,
  ExternalIoError,
  errorCode,
  toRevyeError,
} from './types.mjs';
