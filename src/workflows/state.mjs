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
export function createStateStore(directory, options = {}) {
  if (typeof directory !== 'string' || directory.trim() === '') {
    throw new InputError(ERROR_CODES.MISSING_ARGUMENT, 'state directory must be a non-empty string', 'directory');
  }
  const root = path.resolve(directory);
  const logger = resolveLogger(options.logger);
  const retryPolicy = options.retryPolicy;

  function statePath(runId) {
    if (typeof runId !== 'string' || runId.trim() === '' || /[\\/]/.test(runId)) {
      throw new InputError(ERROR_CODES.INVALID_ARGUMENT, 'runId must be a safe identifier', 'runId');
    }
    return path.join(root, `${runId}.json`);
  }

  async function read(runId) {
    const target = statePath(runId);
    let text;
    try {
      text = await fs.readFile(target, DEFAULT_ENCODING);
    } catch (error) {
      if (error?.code === 'ENOENT') return null;
      throw new ExternalIoError(
        ERROR_CODES.FILE_READ_FAILED,
        `cannot read state "${runId}"`,
        target,
        error,
        { operation: 'state.read', runId },
      );
    }
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (error) {
      throw toRevyeError(error, ERROR_CODES.INVALID_STATE, {
        operation: 'state.read',
        runId,
        path: target,
        retryable: false,
      });
    }
    if (parsed?.schemaVersion !== STATE_VERSION) {
      throw toRevyeError(new Error(`unsupported state schemaVersion: ${parsed?.schemaVersion}`), ERROR_CODES.STALE_STATE, {
        operation: 'state.read',
        runId,
        path: target,
        retryable: false,
      });
    }
    return assertValidState(parsed);
  }

  async function write(state, expectedVersion = null) {
    assertValidState(state);
    const target = statePath(state.runId);
    const current = await read(state.runId);
    if (expectedVersion !== null && current?.version !== expectedVersion) {
      throw toRevyeError(
        new Error(`state version conflict for ${state.runId}: expected ${expectedVersion}, found ${current?.version ?? 'missing'}`),
        ERROR_CODES.STALE_STATE,
        { operation: 'state.write', runId: state.runId, path: target, retryable: false },
      );
    }
    const next = Object.freeze({ ...state, version: (current?.version ?? 0) + 1, updatedAt: new Date().toISOString() });
    await atomicWriteFile(target, `${JSON.stringify(next, null, 2)}\n`, {
      operation: 'state.write',
      logger,
      retryPolicy,
    });
    return next;
  }

  async function remove(runId) {
    const target = statePath(runId);
    const existed = await cleanupPath(target, logger);
    return existed;
  }

  async function list() {
    let entries;
    try {
      entries = await fs.readdir(root, { withFileTypes: true });
    } catch (error) {
      if (error?.code === 'ENOENT') return [];
      throw new ExternalIoError(
        ERROR_CODES.DIRECTORY_READ_FAILED,
        `cannot list state directory "${root}"`,
        root,
        error,
        { operation: 'state.list' },
      );
    }
    return entries
      .filter((e) => e.isFile() && e.name.endsWith('.json'))
      .map((e) => e.name.slice(0, -5))
      .sort();
  }

  return {
    root,
    statePath,
    read,
    write,
    remove,
    list,
    async create(runId, options2 = {}) {
      return write(createRunState(runId, options2), null);
    },
    /** Load a run or create a fresh pending checkpoint when absent. */
    async loadOrCreate(runId, options2 = {}) {
      const existing = await read(runId);
      return existing ?? write(createRunState(runId, options2), null);
    },
  };
}
