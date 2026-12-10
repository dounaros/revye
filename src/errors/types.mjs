/**
 * Typed error hierarchy with unified error codes and diagnostic context.
 *
 * Hierarchy:
 *   RevyeError
 *     ├── ConfigError        (config parsing/loading; carries `field`)
 *     ├── CorpusError        (document/file scoped; carries `fileName`, `line`)
 *     ├── InputError         (boundary violations; carries `parameter`, `value`)
 *     └── ExternalIoError    (wrapped filesystem/external failures; carries `cause`, `path`)
 */
import { ERROR_CODES, isKnownErrorCode } from './codes.mjs';

/** Serialize an arbitrary value into a JSON-safe diagnostic value. */
function serializeContextValue(value, depth = 0) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : String(value);
  if (value instanceof Error) {
    return { name: value.name, message: value.message, code: errorCode(value) };
  }
  if (depth >= 3) return '[truncated]';
  if (Array.isArray(value)) return value.slice(0, 20).map((v) => serializeContextValue(v, depth + 1));
  if (typeof value === 'object') {
    const out = {};
    for (const [key, entry] of Object.entries(value).slice(0, 30)) {
      out[key] = serializeContextValue(entry, depth + 1);
    }
    return out;
  }
  return String(value);
}

/** Base class for every error thrown by Revye. */
export class RevyeError extends Error {
  constructor(code, message, context = {}) {
    const safeCode = isKnownErrorCode(code) ? code : ERROR_CODES.ERROR;
    super(message);
    this.name = new.target.name;
    this.code = safeCode;
    this.context = Object.freeze({ ...context });
    this.operation = context.operation ?? null;
    this.retryable = Boolean(context.retryable);
    this.timestamp = context.timestamp ?? new Date().toISOString();
    if (context.cause !== undefined) {
      this.cause = context.cause;
    }
  }

  /** Return a single-line diagnostic string suitable for logs and CLI stderr. */
  toDiagnostic() {
    const parts = [`[${this.code}] ${this.message}`];
    if (this.operation) parts.push(`operation=${this.operation}`);
    if (this.fileName) parts.push(`file=${this.fileName}`);
    if (this.field) parts.push(`field=${this.field}`);
    if (this.line != null) parts.push(`line=${this.line}`);
    if (this.path) parts.push(`path=${this.path}`);
    return parts.join(' ');
  }

  /** Return a structured, JSON-serializable error record for logs and reports. */
  toJSON() {
    const record = {
      name: this.name,
      code: this.code,
      message: this.message,
      operation: this.operation,
      retryable: this.retryable,
      timestamp: this.timestamp,
      context: serializeContextValue(this.context),
    };
    if (this.fileName != null) record.fileName = this.fileName;
    if (this.field != null) record.field = this.field;
    if (this.line != null) record.line = this.line;
    if (this.path != null) record.path = this.path;
    if (this.cause !== undefined) record.cause = serializeContextValue(this.cause);
    return record;
  }

  /** Return a new error of the same type with merged diagnostic context. */
  withContext(extra = {}) {
    const Ctor = this.constructor;
    if (Ctor === ConfigError) {
      return new Ctor(this.code, this.message, extra.field ?? this.field, {
        ...this.context, ...extra,
      });
    }
    if (Ctor === CorpusError) {
      return new Ctor(this.code, extra.fileName ?? this.fileName, this.message.replace(/^[^:]+: /, ''), {
        ...this.context, ...extra,
      });
    }
    if (Ctor === InputError) {
      return new Ctor(this.code, this.message, extra.parameter ?? this.parameter, {
        ...this.context, ...extra,
      });
    }
    if (Ctor === ExternalIoError) {
      return new Ctor(this.code, this.message, extra.path ?? this.path, this.cause, {
        ...this.context, ...extra,
      });
    }
    return new Ctor(this.code, this.message, { ...this.context, ...extra });
  }
}

/** Configuration validation or config file I/O error. */
export class ConfigError extends RevyeError {
  constructor(code, message, field = null, context = {}) {
    super(code, message, { ...context, field });
    this.field = field;
  }
}

/** Document- or file-scoped corpus error (parsing, limits, state). */
export class CorpusError extends RevyeError {
  constructor(code, fileName, message, context = {}) {
    super(code, `${fileName}: ${message}`, { ...context, fileName });
    this.fileName = fileName;
    this.line = context.line ?? null;
  }
}

/** Boundary violation for function arguments, numeric ranges and state. */
export class InputError extends RevyeError {
  constructor(code, message, parameter = null, context = {}) {
    super(code, message, { ...context, parameter });
    this.parameter = parameter;
  }
}

/** Wrapped failure of an external operation (filesystem, process, network). */
export class ExternalIoError extends RevyeError {
  constructor(code, message, targetPath, cause = undefined, context = {}) {
    super(code, `${message}: ${cause?.message ?? String(cause ?? 'unknown cause')}`, {
      ...context,
      path: targetPath,
      cause,
    });
    this.path = targetPath;
  }
}

/** Extract a stable canonical error code from any thrown value. */
export function errorCode(error) {
  if (error instanceof RevyeError) return error.code;
  if (typeof error?.code === 'string' && isKnownErrorCode(error.code)) return error.code;
  return ERROR_CODES.ERROR;
}

/** Error codes that represent transient conditions eligible for bounded retry. */
export const RETRYABLE_CODES = Object.freeze([
  'FILE_READ_FAILED',
  'FILE_WRITE_FAILED',
  'DIRECTORY_READ_FAILED',
  'DIRECTORY_CREATE_FAILED',
  'ATOMIC_WRITE_FAILED',
  'CONFIG_READ_FAILED',
  'LOCK_CONFLICT',
  'RETRY_EXHAUSTED',
]);

/** Return true when a code represents a transient failure. */
export function isRetryableCode(code) {
  return RETRYABLE_CODES.includes(code);
}

/** Create a typed error from an arbitrary caught value with a default code. */
export function toRevyeError(error, code = ERROR_CODES.ERROR, context = {}) {
  if (error instanceof RevyeError) {
    return Object.keys(context).length > 0 ? error.withContext(context) : error;
  }
  const message = error instanceof Error ? error.message : String(error);
  const resolvedCode = error && typeof error.code === 'string' && isKnownErrorCode(error.code)
    ? error.code
    : code;
  return new RevyeError(resolvedCode, message, {
    ...context,
    cause: error,
    retryable: context.retryable ?? isRetryableCode(resolvedCode),
  });
}
