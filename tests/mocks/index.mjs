/**
 * Lightweight, zero-dependency mocks and spies for unit tests.
 * All helpers are deterministic and restore/clean up their own state.
 */

/** Create a capture stream compatible with `CliIo` and logger sinks. */
export function createCaptureStream() {
  const chunks = [];
  return {
    chunks,
    write(chunk) {
      chunks.push(String(chunk));
      return true;
    },
    text() {
      return chunks.join('');
    },
    lines() {
      return chunks.join('').split('\n').filter(Boolean);
    },
  };
}

/** Create an in-memory CliIo pair with captured stdout/stderr. */
export function createCaptureIo() {
  const stdout = createCaptureStream();
  const stderr = createCaptureStream();
  return { stdout, stderr, io: { stdout, stderr } };
}

/** Create a controllable logger that records calls and never writes to stderr. */
