/**
 * Small I/O helpers so CLI and domain layers never depend on process globals.
 * Includes atomic write-with-cleanup and bounded filesystem retries.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { DEFAULT_ENCODING } from '../config/defaults.mjs';
import { ERROR_CODES, ExternalIoError, toRevyeError } from '../errors/index.mjs';
import { retryAsync } from '../core/retry.mjs';
import { resolveLogger } from '../logging/index.mjs';

export const defaultIo = Object.freeze({ stdout: process.stdout, stderr: process.stderr });

export function resolveIo(io = defaultIo) {
  if (io === null || typeof io !== 'object') {
    throw new TypeError('io must be an object with stdout and stderr writers');
  }
  const stdout = io.stdout ?? defaultIo.stdout;
  const stderr = io.stderr ?? defaultIo.stderr;
  if (typeof stdout?.write !== 'function' || typeof stderr?.write !== 'function') {
    throw new TypeError('io.stdout and io.stderr must provide a write() method');
  }
  return { stdout, stderr };
}

export function writeLines(stream, lines) {
  for (const line of lines) {
    stream.write(`${line}\n`);
  }
}

/** Best-effort removal of a temporary artifact; failures never mask the primary error. */
export async function cleanupPath(filePath, logger = undefined) {
  if (typeof filePath !== 'string' || filePath === '') return false;
  try {
    await fs.rm(filePath, { force: true });
    return true;
  } catch (error) {
    logger?.warn('cleanup failed', { stage: 'cleanup', path: filePath }, error);
    return false;
  }
}

/** Run a cleanup callback once, capturing (but not masking) cleanup errors. */
export async function runCleanup(fn, logger = undefined, context = {}) {
  if (typeof fn !== 'function') return { ok: true, skipped: true };
  try {
    await fn();
    return { ok: true };
  } catch (error) {
    logger?.warn('cleanup failed', { stage: 'cleanup', ...context }, error);
    return { ok: false, error: toRevyeError(error) };
  }
}

/**
 * Atomically write a UTF-8 file via a unique sibling temp file and rename.
 * On any failure the temp file is removed; the destination is never left partial.
 */
export async function atomicWriteFile(target, content, options = {}) {
  if (typeof target !== 'string' || target.trim() === '') {
    throw new ExternalIoError(ERROR_CODES.FILE_WRITE_FAILED, 'target path must be a non-empty string', target);
  }
  if (typeof content !== 'string') {
    throw new TypeError('content must be a string');
  }
  const resolved = path.resolve(target);
  const directory = path.dirname(resolved);
  const logger = resolveLogger(options.logger);
  const operation = options.operation ?? 'atomicWriteFile';
  const suffix = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const tempPath = `${resolved}.${suffix}.tmp`;
  let createdDir = false;

  try {
    await retryAsync(
      async () => {
        try {
          await fs.mkdir(directory, { recursive: true });
          createdDir = true;
        } catch (error) {
          throw new ExternalIoError(ERROR_CODES.DIRECTORY_CREATE_FAILED, `cannot create directory "${directory}"`, directory, error, { operation });
        }
        try {
          await fs.writeFile(tempPath, content, DEFAULT_ENCODING);
        } catch (error) {
          throw new ExternalIoError(ERROR_CODES.FILE_WRITE_FAILED, `cannot write temp file "${tempPath}"`, tempPath, error, { operation });
        }
        try {
          await fs.rename(tempPath, resolved);
        } catch (error) {
          throw new ExternalIoError(ERROR_CODES.ATOMIC_WRITE_FAILED, `cannot replace "${resolved}"`, resolved, error, { operation });
        }
      },
      {
        policy: options.retryPolicy,
        operation,
        signal: options.signal,
        logger,
        onRetry: options.onRetry,
      },
    );
    return { path: resolved, tempPath, createdDir, bytes: Buffer.byteLength(content, DEFAULT_ENCODING) };
  } catch (error) {
    const cleanup = await cleanupPath(tempPath, logger);
    logger.logError(error, { operation, stage: 'atomicWrite.failed', path: resolved, tempPath, tempCleaned: cleanup });
    throw toRevyeError(error).withContext({ operation, path: resolved, tempPath, tempCleaned: cleanup });
  }
}
