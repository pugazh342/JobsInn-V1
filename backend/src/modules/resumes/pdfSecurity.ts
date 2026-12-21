import crypto from 'node:crypto';

export const MAX_RESUME_BYTES = 5 * 1024 * 1024;

export type PdfRejectionCode =
  | 'PDF_EMPTY'
  | 'PDF_TOO_LARGE'
  | 'PDF_DOUBLE_EXTENSION'
  | 'PDF_INVALID_NAME'
  | 'PDF_INVALID_MAGIC'
  | 'PDF_MALFORMED'
  | 'PDF_ACTIVE_CONTENT_BLOCKED'
  | 'PDF_DOS_RISK';

export class PdfValidationError extends Error {
  readonly code: PdfRejectionCode;
  readonly status = 400;

  constructor(code: PdfRejectionCode, message: string) {
    super(message);
    this.name = 'PdfValidationError';
    this.code = code;
  }
}

const RISKY_TOKENS = [
  '/JavaScript',
  '/JS',
  '/OpenAction',
  '/AA',
  '/Launch',
  '/EmbeddedFile',
  '/RichMedia',
  '/SubmitForm',
  '/ImportData',
  '/GoToR',
  '/XFA',
] as const;

const DISALLOWED_SECOND_EXT = new Set([
  'exe', 'js', 'mjs', 'cjs', 'html', 'htm', 'svg', 'xml', 'sh', 'bat', 'cmd', 'ps1', 'php', 'jsp', 'asp', 'aspx',
]);

export function sha256Hex(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export function logRejectedPdf(meta: { uid?: string; reason: PdfRejectionCode; bytes: number; sha256: string; fileName?: string }) {
  console.warn('[resume-pdf-rejected]', {
    event: 'resume_pdf_rejected',
    uid: meta.uid ?? null,
    reason: meta.reason,
    bytes: meta.bytes,
    sha256: meta.sha256,
    // never log raw content; only a minimal sanitized filename indicator
    fileName: meta.fileName ? meta.fileName.slice(0, 120) : null,
  });
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase();
}

export function assertSafePdfFileName(fileName: string): void {
  const name = normalizeName(fileName);
  if (!name || name.length > 255) {
    throw new PdfValidationError('PDF_INVALID_NAME', 'Invalid resume file name.');
  }
  // Reject control chars / path separators.
  if (/[\x00-\x1f\x7f\\\/]/.test(name)) {
    throw new PdfValidationError('PDF_INVALID_NAME', 'Invalid resume file name.');
  }

  const parts = name.split('.').filter(Boolean);
  const ext = parts[parts.length - 1] || '';
  const second = parts.length >= 3 ? parts[parts.length - 2] : '';

  // Detect suspicious double extensions before generic extension checks.
  if (parts.includes('pdf') && ext !== 'pdf') {
    if (DISALLOWED_SECOND_EXT.has(ext) || DISALLOWED_SECOND_EXT.has(second) || ext === 'pdf') {
      throw new PdfValidationError('PDF_DOUBLE_EXTENSION', 'Suspicious double-extension file name was blocked.');
    }
    throw new PdfValidationError('PDF_DOUBLE_EXTENSION', 'Suspicious double-extension file name was blocked.');
  }
  if (ext === 'pdf' && parts.length > 2) {
    if (DISALLOWED_SECOND_EXT.has(second)) {
      throw new PdfValidationError('PDF_DOUBLE_EXTENSION', 'Suspicious double-extension file name was blocked.');
    }
    throw new PdfValidationError('PDF_DOUBLE_EXTENSION', 'Files with double extensions are not allowed.');
  }

  if (!name.endsWith('.pdf')) {
    throw new PdfValidationError('PDF_INVALID_NAME', 'Only .pdf resume files are accepted.');
  }

  // expected: [something, "pdf"]
  if (parts.length !== 2) {
    throw new PdfValidationError('PDF_INVALID_NAME', 'Only a single .pdf extension is allowed.');
  }

  // basic safe basename
  if (!/^[a-z0-9][a-z0-9._ -]*\.pdf$/.test(name)) {
    // allow unicode names by falling back to a looser check after extension validation
    if (!name.endsWith('.pdf')) {
      throw new PdfValidationError('PDF_INVALID_NAME', 'Only .pdf resume files are accepted.');
    }
  }
}

function hasPdfMagic(buffer: Buffer): boolean {
  return (
    buffer.length >= 5 &&
    buffer[0] === 0x25 && // %
    buffer[1] === 0x50 && // P
    buffer[2] === 0x44 && // D
    buffer[3] === 0x46 && // F
    buffer[4] === 0x2d // -
  );
}

function hasEofMarker(buffer: Buffer): boolean {
  const tailLen = Math.min(buffer.length, 2048);
  const tail = buffer.subarray(buffer.length - tailLen).toString('latin1');
  return tail.includes('%%EOF');
}

function decodePdfNameEscapes(input: string): string {
  // Bounded decode of #XX hex escapes used in PDF names.
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '#' && i + 2 < input.length) {
      const h1 = input[i + 1];
      const h2 = input[i + 2];
      const isHex = /[0-9A-Fa-f]/.test(h1) && /[0-9A-Fa-f]/.test(h2);
      if (isHex) {
        out += String.fromCharCode(parseInt(h1 + h2, 16));
        i += 2;
        continue;
      }
    }
    out += ch;
  }
  return out;
}

function countToken(haystack: string, needle: string): number {
  let count = 0;
  let pos = 0;
  while (pos < haystack.length) {
    const idx = haystack.indexOf(needle, pos);
    if (idx === -1) break;
    count++;
    pos = idx + needle.length;
    if (count > 50000) break; // hard stop
  }
  return count;
}

function isPdfNameDelimiter(ch: string | undefined): boolean {
  if (ch === undefined) return true;
  return ch === ' ' || ch === '\n' || ch === '\r' || ch === '\t' || ch === '\f' ||
    ch === '/' || ch === '<' || ch === '>' || ch === '(' || ch === ')' ||
    ch === '[' || ch === ']' || ch === '{' || ch === '}';
}

function containsPdfToken(haystack: string, token: string): boolean {
  let pos = 0;
  while (pos < haystack.length) {
    const idx = haystack.indexOf(token, pos);
    if (idx === -1) return false;
    const next = haystack[idx + token.length];
    if (isPdfNameDelimiter(next)) return true;
    pos = idx + 1;
  }
  return false;
}

export function validatePdfBuffer(buffer: Buffer, fileName: string, uid?: string): { sha256: string } {
  const sha256 = sha256Hex(buffer);

  const reject = (code: PdfRejectionCode, message: string): never => {
    logRejectedPdf({ uid, reason: code, bytes: buffer.length, sha256, fileName });
    throw new PdfValidationError(code, message);
  };

  if (!buffer || buffer.length === 0) {
    reject('PDF_EMPTY', 'The uploaded file is empty.');
  }
  if (buffer.length > MAX_RESUME_BYTES) {
    reject('PDF_TOO_LARGE', 'Resume PDF must be 5 MB or smaller.');
  }

  assertSafePdfFileName(fileName);

  if (!hasPdfMagic(buffer)) {
    reject('PDF_INVALID_MAGIC', 'Invalid PDF file. Please upload a real PDF document.');
  }
  if (!hasEofMarker(buffer)) {
    reject('PDF_MALFORMED', 'The PDF file appears malformed or incomplete. Please export a clean PDF and try again.');
  }

  // Bounded content scan. latin1 preserves bytes 1:1 for token matching.
  const raw = buffer.toString('latin1');
  const decoded = decodePdfNameEscapes(raw);

  for (const token of RISKY_TOKENS) {
    if (containsPdfToken(decoded, token) || containsPdfToken(raw, token)) {
      reject(
        'PDF_ACTIVE_CONTENT_BLOCKED',
        'This PDF contains active or embedded content that is not allowed. Please export a clean PDF without scripts, forms, or embedded files.'
      );
    }
  }

  // Basic density / DoS-risk indicators (bounded, no regex backtracking).
  const objCount = countToken(raw, ' obj');
  const streamCount = countToken(raw, 'stream');
  const endobjCount = countToken(raw, 'endobj');
  if (objCount > 20000 || endobjCount > 20000 || streamCount > 8000) {
    reject('PDF_DOS_RISK', 'This PDF is too complex to process safely. Please upload a simpler PDF export.');
  }

  // Suspiciously huge xref/stream imbalance heuristic
  if (streamCount > 0 && objCount > 0 && streamCount > objCount * 2) {
    reject('PDF_DOS_RISK', 'This PDF structure looks unsafe. Please upload a simpler PDF export.');
  }

  return { sha256 };
}
