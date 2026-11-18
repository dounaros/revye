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
export async function retryAsync(fn, options = {}) {
  if (typeof fn !== 'function') throw new TypeError('fn must be a function');
  const policy = resolveRetryPolicy(options.policy ?? {});
  const operation = options.operation ?? 'retryAsync';
  const signal = options.signal;
  const logger = resolveLogger(options.logger);
  const canRetry = options.retryable ?? ((error) => error.retryable === true || isRetryableCode(errorCode(error)));

  let lastError = null;
  let retries = 0;
  for (let attempt = 1; attempt <= policy.maxAttempts; attempt += 1) {
    assertNotAborted(signal, operation);
    try {
      return await fn(attempt, { signal });
    } catch (caught) {
      const error = toRevyeError(caught, ERROR_CODES.ERROR, { operation, retryable: false });
      lastError = error;
      if (error.code === ERROR_CODES.OPERATION_ABORTED || signal?.aborted) {
        throw error.withContext({ operation, retryable: false });
      }
      const retryable = canRetry(error);
      if (!retryable || attempt === policy.maxAttempts) {
        if (retryable && attempt === policy.maxAttempts) {
          logger.logError(error, { operation, stage: 'retry.exhausted', attempts: attempt, retries });
          throw toRevyeError(
            new Error(`${operation} failed after ${attempt} attempts: ${error.message}`),
            ERROR_CODES.RETRY_EXHAUSTED,
            { operation, attempts: attempt, retries, retryable: false, cause: error },
          );
        }
        logger.logError(error, { operation, stage: 'retry.abort', attempts: attempt, retries });
        throw error.withContext({ operation, attempts: attempt, retries });
      }
      const delayMs = backoffDelay(attempt, policy);
      retries += 1;
      const event = {
        operation,
        stage: 'retry.attempt',
        attempt,
        nextAttempt: attempt + 1,
        delayMs,
        code: error.code,
        retryable: true,
      };
      logger.warn(`retrying ${operation} after ${error.code}`, event, error);
      options.onRetry?.(event);
      await wait(delayMs, signal);
    }
  }
  throw lastError ?? toRevyeError(new Error('retry loop ended unexpectedly'), ERROR_CODES.RETRY_EXHAUSTED);
}
