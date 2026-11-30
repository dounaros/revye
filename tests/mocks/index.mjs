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
export function createMockLogger(options = {}) {
  const calls = [];
  const sink = options.sink ?? { write: (record) => { calls.push({ method: 'write', record }); return true; } };
  const record = (method, message, context, error) => {
    calls.push({ method, message, context, error });
    return { level: method, message };
  };
  return {
    calls,
    level: options.level ?? 'debug',
    debug: (message, context) => record('debug', message, context),
    info: (message, context) => record('info', message, context),
    warn: (message, context, error) => record('warn', message, context, error),
    error: (message, context, error) => record('error', message, context, error),
    logError: (error, context = {}) => record('error', error?.message ?? String(error), context, error),
    child: () => createMockLogger({ sink }),
  };
}

/** Create a function that fails `times` times with `error` then resolves `value`. */
export function createFlakyOperation(error, times = 1, value = 'ok') {
  let attempts = 0;
  return {
    attempts: () => attempts,
    fn: async () => {
      attempts += 1;
      if (attempts <= times) throw error;
      return value;
    },
  };
}

/** Create a fake fs-like object whose methods throw Node-style errors. */
export function createFailingFs(methods) {
  const calls = [];
  const fs = {};
  for (const [method, error] of Object.entries(methods)) {
    fs[method] = async (...args) => {
      calls.push({ method, args });
      throw error;
    };
  }
  return { fs, calls };
}

/** Create an AbortController that fires after `after` awaited calls. */
export function createAbortAfter(controller, after = 1) {
  let count = 0;
  return () => {
    count += 1;
    if (count >= after) controller.abort();
  };
}
