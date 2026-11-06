/**
 * Canonical issue codes and factory for validation/parsing diagnostics.
 * Codes are sourced from the unified catalogue so issues and thrown errors
 * always share the same UPPER_SNAKE_CASE vocabulary.
 */
import { ERROR_CODES } from '../errors/codes.mjs';

export const ISSUE_CODES = Object.freeze({ ...ERROR_CODES });

/**
 * Create a ValidationIssue contract value.
 * @param {string} code
 * @param {string} file
 * @param {string} message
 * @param {number|null} [line]
 */
export function createIssue(code, file, message, line = null) {
  return {
    code: typeof code === 'string' && code ? code : ERROR_CODES.ERROR,
    file: typeof file === 'string' ? file : '<unnamed>',
    line: Number.isSafeInteger(line) && line >= 1 ? line : null,
    message: typeof message === 'string' ? message : String(message ?? ''),
  };
}
