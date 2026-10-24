/** Small I/O helpers so CLI and domain layers never depend on process globals. */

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
