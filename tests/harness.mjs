/**
 * Shared test harness: isolated temporary directories and deterministic helpers.
 * Uses node:test + node:assert/strict (no external test runner dependencies).
 */
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** Run `fn` with a fresh temporary directory and always remove it afterwards. */
export async function withTempDir(fn, prefix = 'revye-unit-') {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  try {
    return await fn(dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

/** Assert that `fn` throws a typed RevyeError with the expected code (sync or async). */
export async function assertErrorCode(assert, fn, code, ErrorClass = undefined) {
  let thrown = null;
  try {
    await fn();
  } catch (error) {
    thrown = error;
  }
  assert.ok(thrown, `expected an error with code ${code}`);
  assert.equal(thrown.code, code);
  if (ErrorClass) assert.ok(thrown instanceof ErrorClass, `expected ${ErrorClass.name}`);
  return thrown;
}

/** Write a UTF-8 fixture file inside a temporary directory. */
export async function writeFixture(dir, name, content) {
  const target = path.join(dir, name);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, content, 'utf8');
  return target;
}
