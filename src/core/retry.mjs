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
export function resolveRetryPolicy(policy = {}) {
  if (policy === null || typeof policy !== 'object' || Array.isArray(policy)) {
    throw new TypeError('retry policy must be an object');
  }
  const resolved = { ...DEFAULT_RETRY_POLICY, ...policy };
  if (!Number.isSafeInteger(resolved.maxAttempts) || resolved.maxAttempts < 1 || resolved.maxAttempts > 10) {
    throw new RangeError('retry policy maxAttempts must be an integer between 1 and 10');
  }
  if (!Number.isFinite(resolved.baseDelayMs) || resolved.baseDelayMs < 0 || resolved.baseDelayMs > 60_000) {
    throw new RangeError('retry policy baseDelayMs must be between 0 and 60000');
  }
  if (!Number.isFinite(resolved.maxDelayMs) || resolved.maxDelayMs < resolved.baseDelayMs) {
    throw new RangeError('retry policy maxDelayMs must be >= baseDelayMs');
  }
  if (!Number.isFinite(resolved.factor) || resolved.factor < 1 || resolved.factor > 10) {
    throw new RangeError('retry policy factor must be between 1 and 10');
  }
  if (!Number.isFinite(resolved.jitter) || resolved.jitter < 0 || resolved.jitter > 1) {
    throw new RangeError('retry policy jitter must be between 0 and 1');
  }
  return Object.freeze(resolved);
}

/** Compute exponential backoff delay for a 1-based retry number. */
export function backoffDelay(retryNumber, policy = DEFAULT_RETRY_POLICY) {
  const resolved = resolveRetryPolicy(policy);
  const raw = Math.min(resolved.maxDelayMs, resolved.baseDelayMs * (resolved.factor ** (retryNumber - 1)));
  const spread = raw * resolved.jitter;
  return Math.round(raw - spread + Math.random() * 2 * spread);
}

/** Throw an OPERATION_ABORTED error when the signal has already fired. */
export function assertNotAborted(signal, operation = 'operation') {
  if (signal?.aborted) {
    throw toRevyeError(
      new Error(`operation aborted: ${operation}`),
      ERROR_CODES.OPERATION_ABORTED,
      { operation, retryable: false },
    );
  }
}

function wait(delayMs, signal) {
  if (delayMs <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(toRevyeError(new Error('aborted while waiting'), ERROR_CODES.OPERATION_ABORTED, { retryable: false }));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, delayMs);
    function onAbort() {
      clearTimeout(timer);
      reject(toRevyeError(new Error('aborted while waiting'), ERROR_CODES.OPERATION_ABORTED, { retryable: false }));
    }
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Execute an async function with a bounded retry budget.
 * @param {(attempt: number, context: { signal?: AbortSignal }) => Promise<unknown>} fn
 * @param {{ policy?: object, operation?: string, signal?: AbortSignal,
 *   retryable?: (error: Error) => boolean, logger?: object,
 *   onRetry?: (event: object) => void }} [options]
 */
