/**
 * Minimal reproducible corpus document fixtures.
 * `makeCorpusDocument` produces a CRLF or LF template with a controlled number
 * of well-formed "<headline>\n| 来源：<url>" record pairs.
 */
import { SOURCE_PREFIX, UPDATE_TIME_PREFIX, EOF_MARKER, SECTION_LABELS } from '../../src/utils/constants.mjs';

export const FIXTURE_TITLE = '示例标题';
export const FIXTURE_UPDATE_TIME = '09-24 2026-09-24 00:22(UTC+8)';
export const FIXTURE_COLUMN = 'AI Builders Digest';
export const FIXTURE_TOPIC = '示例主题';
export const FIXTURE_URL = 'https://github.com/org/repo/blob/main/doc-0.md';
export const FIXTURE_FILE = 'aflou-43451.md';
