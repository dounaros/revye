/** Domain error type shared by parsing, validation and inventory. */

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
  return typeof error?.code === 'string' && error.code ? error.code : 'ERROR';
}
