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

