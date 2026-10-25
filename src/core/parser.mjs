/**
 * Parse a single corpus document into structured sections.
 * Documents use CRLF line endings and a fixed template:
 * title, update time, section/topic line, 摘要, 正文, then N pairs of
 * "<brief headline>\n| 来源：<url>".
 */
import {
  SECTION_PATTERN,
  SOURCE_PREFIX,
  UPDATE_TIME_PREFIX,
  EOF_MARKER,
} from '../utils/constants.mjs';
import { readLabeledLine, splitLines } from '../utils/text.mjs';
import { CorpusError } from './errors.mjs';

