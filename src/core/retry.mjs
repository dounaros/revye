/**
 * Bounded retry with exponential backoff, abort support and structured events.
 * Only transient failures are retried; deterministic errors fail immediately.
 */
import { ERROR_CODES, isRetryableCode, toRevyeError, errorCode } from '../errors/index.mjs';
import { resolveLogger } from '../logging/index.mjs';

export const DEFAULT_RETRY_POLICY = Object.freeze({
  maxAttempts: 3,
  baseDelayMs: 10,
  maxDelayMs: 250,
  factor: 2,
  jitter: 0,
});

/** Validate and normalize a retry policy. */
