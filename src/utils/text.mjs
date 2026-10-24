/** Text normalization helpers shared by the core domain layer. */

export function normalizeNewlines(content) {
  return content.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

export function splitLines(content) {
  const lines = normalizeNewlines(content).split('\n');
  if (lines[lines.length - 1] === '') {
    lines.pop();
  }
  return lines;
}

export function readLabeledLine(lines, index, label) {
  const line = lines[index]?.trim() ?? '';
  return line.startsWith(label) ? line.slice(label.length).trim() : '';
}

/** Escape a cell for a Markdown table (pipes, newlines and surrounding whitespace). */
export function escapeMarkdownCell(value) {
  return String(value).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
}
