/** Directory inventory: scan, parse, validate and summarize a corpus. */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { CORPUS_FILE_PATTERN } from '../utils/constants.mjs';
import { CorpusError } from './errors.mjs';
import { parseCorpusDocument } from './parser.mjs';
import { resolveLimits, validateDocument } from './validator.mjs';

