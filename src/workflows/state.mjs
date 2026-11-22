/**
 * Durable workflow checkpoint store with optimistic concurrency, rollback and
 * crash recovery. State files are replaced atomically so a crash never yields
 * a truncated checkpoint.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { DEFAULT_ENCODING } from '../config/defaults.mjs';
import {
  ERROR_CODES,
  ExternalIoError,
  InputError,
  toRevyeError,
} from '../errors/index.mjs';
import { resolveLogger } from '../logging/index.mjs';
import { atomicWriteFile, cleanupPath } from '../utils/io.mjs';

export const STATE_VERSION = 1;
export const TERMINAL_STATUSES = Object.freeze(['completed', 'failed', 'rolled_back']);
export const RUNNING_STATUSES = Object.freeze(['pending', 'running', 'rolling_back']);

/** Validate a state value before persisting it. */
export function assertValidState(state) {
  if (state === null || typeof state !== 'object' || Array.isArray(state)) {
    throw new InputError(ERROR_CODES.INVALID_STATE, 'state must be a JSON object', 'state');
  }
  if (typeof state.runId !== 'string' || state.runId.trim() === '') {
    throw new InputError(ERROR_CODES.MISSING_ARGUMENT, 'state.runId must be a non-empty string', 'runId');
  }
  if (!Number.isSafeInteger(state.version) || state.version < 1) {
    throw new InputError(ERROR_CODES.INVALID_RANGE, 'state.version must be a positive integer', 'version');
  }
  if (typeof state.status !== 'string' || state.status.trim() === '') {
    throw new InputError(ERROR_CODES.MISSING_ARGUMENT, 'state.status must be a non-empty string', 'status');
  }
  return state;
}

/** Create a canonical initial checkpoint for a workflow run. */
export function createRunState(runId, options = {}) {
  if (typeof runId !== 'string' || runId.trim() === '') {
    throw new InputError(ERROR_CODES.MISSING_ARGUMENT, 'runId must be a non-empty string', 'runId');
  }
  return assertValidState({
    schemaVersion: STATE_VERSION,
    runId,
    operation: options.operation ?? 'workflow',
    status: 'pending',
    version: 1,
    attempt: 0,
    completedSteps: [],
    idempotencyKeys: [],
    artifacts: [],
    errors: [],
    createdAt: options.createdAt ?? new Date().toISOString(),
    updatedAt: options.updatedAt ?? new Date().toISOString(),
  });
}

/** Create a checkpoint store rooted at `directory`. */
