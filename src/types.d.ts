/** Parsed source record: a brief headline followed by a `| 来源：` line. */
export interface SourceRecord {
  headline: string;
  url: string;
  /** 1-based line number of the source line within the document. */
  line: number;
}

/** Structured view of one archived corpus document. */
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
