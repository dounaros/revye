/** Domain error type shared by parsing, validation and inventory. */
import { ISSUE_CODES } from '../contracts/issues.mjs';

export class CorpusError extends Error {
  constructor(code, fileName, message) {
    super(`${fileName}: ${message}`);
    this.name = 'CorpusError';
    this.code = code;
    this.fileName = fileName;
  }
}

export function errorCode(error) {
  if (error instanceof CorpusError) return error.code;
  if (typeof error?.code === 'string' && error.code) return error.code;
  return ISSUE_CODES.ERROR;
}
