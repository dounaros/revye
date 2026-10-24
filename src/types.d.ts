/** Public TypeScript declarations for the layered Revye API. */

export interface SourceRecord {
  headline: string;
  url: string;
  /** 1-based line number of the source line within the document. */
  line: number;
}

export interface CorpusDocument {
  fileName: string;
  title: string;
  updateTime: string;
  column: string;
  topic: string;
  articleLines: string[];
  records: SourceRecord[];
  crlf: boolean;
  lineCount: number;
}

export interface ValidationIssue {
  code: string;
  file: string;
  line: number | null;
  message: string;
}

export interface CorpusLimits {
  maxFileBytes: number;
  maxFiles: number;
  maxRecords: number;
}

export interface InventorySummary {
  directory: string;
  fileCount: number;
  corpusFileCount: number;
  nonCorpusFiles: string[];
  totalBytes: number;
  recordCount: number;
  crlfCount: number;
  distinctTitles: number;
  distinctHeadlines: number;
  distinctUrls: number;
  updates: Record<string, number>;
  issueCount: number;
  issues: ValidationIssue[];
}

export interface InventoryReport extends InventorySummary {
  titles: Set<string>;
  headlines: Set<string>;
  urls: Set<string>;
  files: CorpusDocument[];
}

export interface OwnershipRow {
  path: string;
  role: string;
  status: 'active' | 'frozen';
}

export interface CliIo {
  stdout: { write(chunk: string): boolean };
  stderr: { write(chunk: string): boolean };
}

export type ParsedCliArgs =
  | { command: 'none' }
  | { command: 'help' }
  | { command: 'inventory' | 'validate' | 'map'; dir: string; out: string }
  | { error: string };

export declare const CORPUS_FILE_PATTERN: RegExp;
export declare const SOURCE_PREFIX: string;
export declare const GITHUB_URL_PATTERN: RegExp;
export declare const SECTION_PATTERN: RegExp;
export declare const UPDATE_TIME_PREFIX: string;
export declare const EOF_MARKER: string;
export declare const DEFAULT_CORPUS_LIMITS: Readonly<CorpusLimits>;
export declare const DEFAULT_MAP_OUTPUT: string;
export declare const OWNERSHIP_TABLE: OwnershipRow[];
export declare const USAGE: string;
export declare const COMMANDS: readonly string[];

export declare class CorpusError extends Error {
  readonly code: string;
  readonly fileName: string;
  constructor(code: string, fileName: string, message: string);
}

export declare function errorCode(error: unknown): string;
export declare function normalizeNewlines(content: string): string;
export declare function splitLines(content: string): string[];
export declare function readLabeledLine(lines: string[], index: number, label: string): string;
export declare function escapeMarkdownCell(value: unknown): string;
export declare function resolveIo(io?: CliIo): CliIo;
export declare function writeLines(stream: CliIo['stdout'], lines: string[]): void;

export declare function parseCorpusDocument(content: string, fileName?: string): CorpusDocument;
export declare function resolveLimits(limits?: Partial<CorpusLimits>): CorpusLimits;
export declare function validateDocument(doc: CorpusDocument, limits?: CorpusLimits): ValidationIssue[];
export declare function inventoryCorpus(dir: string, options?: { limits?: Partial<CorpusLimits> }): Promise<InventoryReport>;
export declare function summarizeReport(report: InventoryReport): InventorySummary;
export declare function renderRepositoryMap(summary: InventorySummary, ownership?: OwnershipRow[]): string;
export declare function parseCliArgs(argv?: string[]): ParsedCliArgs;
export declare function runCli(argv?: string[], io?: CliIo): Promise<number>;
export declare function isDirectInvocation(moduleUrl: string, argv1?: string): boolean;
