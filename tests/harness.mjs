/**
 * Shared test harness: isolated temporary directories and deterministic helpers.
 * Uses node:test + node:assert/strict (no external test runner dependencies).
 */
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** Run `fn` with a fresh temporary directory and always remove it afterwards. */
