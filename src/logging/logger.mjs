/**
 * Structured JSON-line logging with correlation context and safe serialization.
 *
 * All log records are single-line JSON objects with stable fields:
 * timestamp, level, message, correlationId, operation, and optional context.
 * The logger never throws on unavailable sinks or circular context values.
 */
import { randomUUID } from 'node:crypto';
import { errorCode, toRevyeError } from '../errors/index.mjs';

export const LOG_LEVELS = Object.freeze({
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
});

export const DEFAULT_LOG_LEVEL = 'info';

/** Keys whose values must be masked in structured log records. */
export const REDACTED_KEYS = Object.freeze([
  'authorization',
  'cookie',
  'password',
  'secret',
  'token',
  'apikey',
  'api_key',
]);

const REDACTED_VALUE = '[REDACTED]';

export function normalizeLogLevel(level) {
  if (typeof level !== 'string' || !Object.hasOwn(LOG_LEVELS, level.toLowerCase())) {
    return DEFAULT_LOG_LEVEL;
  }
  return level.toLowerCase();
}

/** Convert arbitrary values into compact, JSON-safe, redacted log fields. */
export function sanitizeLogValue(value, seen = new WeakSet(), depth = 0) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string') return value.slice(0, 2000);
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : String(value);
  if (typeof value === 'bigint') return String(value);
  if (value instanceof Error) {
    const err = toRevyeError(value);
    return { name: err.name, code: err.code, message: err.message, retryable: err.retryable };
  }
  if (depth >= 4 || seen.has(value)) return '[truncated]';
  seen.add(value);
  if (Array.isArray(value)) {
    return value.slice(0, 25).map((item) => sanitizeLogValue(item, seen, depth + 1));
  }
  if (value instanceof Map) {
    return sanitizeLogValue(Object.fromEntries(value), seen, depth + 1);
  }
  if (typeof value === 'object') {
    const out = {};
    for (const [key, entry] of Object.entries(value).slice(0, 40)) {
      const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, '');
      out[key] = REDACTED_KEYS.includes(normalized)
        ? REDACTED_VALUE
        : sanitizeLogValue(entry, seen, depth + 1);
    }
    return out;
  }
  return String(value);
}

/** Create a process-wide default JSON-line sink bound to stderr. */
export function createStderrSink(stream = process.stderr) {
  return {
    write(record) {
      try {
        stream.write(`${JSON.stringify(record)}\n`);
      } catch {
        // Logging must never mask the original failure.
      }
      return true;
    },
  };
}

/** Create an in-memory sink, useful for tests and diagnostic capture. */
export function createMemorySink() {
  const records = [];
  return {
    records,
    write(record) {
      records.push(record);
      return true;
    },
  };
}

/**
 * Create a structured logger.
 * @param {{ level?: string, sink?: { write: (record: object) => unknown },
 *   correlationId?: string, operation?: string, baseContext?: object }} [options]
 */
export function createLogger(options = {}) {
  const sink = options.sink ?? createStderrSink();
  const level = normalizeLogLevel(options.level ?? DEFAULT_LOG_LEVEL);
  const correlationId = options.correlationId ?? randomUUID();
  const operation = options.operation ?? null;
  const baseContext = sanitizeLogValue(options.baseContext ?? {}) ?? {};

  function emit(logLevel, message, context = {}, error = undefined) {
    if (LOG_LEVELS[logLevel] < LOG_LEVELS[level]) return null;
    const record = {
      timestamp: new Date().toISOString(),
      level: logLevel,
      message: String(message),
      correlationId,
      ...(operation ? { operation } : {}),
      ...baseContext,
    };
    const safeContext = sanitizeLogValue(context);
    if (safeContext && typeof safeContext === 'object' && !Array.isArray(safeContext)) {
      Object.assign(record, safeContext);
    } else if (safeContext !== null) {
      record.context = safeContext;
    }
    if (error !== undefined) {
      const err = toRevyeError(error);
      record.error = { code: errorCode(err), message: err.message, retryable: err.retryable };
      if (err.stack) record.error.stack = err.stack.split('\n').slice(0, 6).join('\n');
    }
    try {
      sink.write(record);
    } catch {
      // Never allow a logging failure to break the caller's workflow.
    }
    return record;
  }

  return {
    level,
    correlationId,
    operation,
    debug: (message, context) => emit('debug', message, context),
    info: (message, context) => emit('info', message, context),
    warn: (message, context, error) => emit('warn', message, context, error),
    error: (message, context, error) => emit('error', message, context, error),
    logError(error, context = {}) {
      const err = toRevyeError(error);
      return emit('error', err.message, {
        ...err.toJSON(),
        ...context,
      }, err);
    },
    child(fields = {}) {
      return createLogger({
        level,
        sink,
        correlationId: fields.correlationId ?? correlationId,
        operation: fields.operation ?? operation,
        baseContext: { ...baseContext, ...sanitizeLogValue(fields.context ?? {}) },
      });
    },
  };
}

/** Resolve a logger from an explicit logger, or fall back to a fresh one. */
export function resolveLogger(loggerOrOptions) {
  if (loggerOrOptions && typeof loggerOrOptions.info === 'function') return loggerOrOptions;
  return createLogger(loggerOrOptions ?? {});
}
