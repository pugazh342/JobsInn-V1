import { describe, expect, it } from 'vitest';
import { validatePdfBuffer, PdfValidationError } from '../../src/modules/resumes/pdfSecurity';

function makeMinimalPdf(extra = ''): Buffer {
  const content = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 144] /Contents 4 0 R >>
endobj
4 0 obj
<< /Length 44 >>
stream
BT /F1 12 Tf 72 72 Td (Hello JobsIn) Tj ET
endstream
endobj
xref
0 5
0000000000 65535 f 
trailer
<< /Root 1 0 R /Size 5 >>
%%EOF
${extra}`;
  return Buffer.from(content, 'latin1');
}

describe('pdfSecurity.validatePdfBuffer', () => {
  it('accepts a valid minimal PDF', () => {
    const buf = makeMinimalPdf();
    const result = validatePdfBuffer(buf, 'resume.pdf', 'user-1');
    expect(result.sha256).toMatch(/^[a-f0-9]{64}$/);
  });

  it('rejects renamed non-PDF content (.exe/html content) as PDF_INVALID_MAGIC', () => {
    const exeLike = Buffer.from('MZ\x90\x00<html><script>alert(1)</script>', 'latin1');
    expect(() => validatePdfBuffer(exeLike, 'resume.pdf', 'u1')).toThrowError(PdfValidationError);
    try {
      validatePdfBuffer(exeLike, 'resume.pdf', 'u1');
    } catch (e: any) {
      expect(e.code).toBe('PDF_INVALID_MAGIC');
    }
  });

  it('rejects double extension .pdf.js', () => {
    const buf = makeMinimalPdf();
    expect(() => validatePdfBuffer(buf, 'resume.pdf.js', 'u1')).toThrowError(PdfValidationError);
    try {
      validatePdfBuffer(buf, 'resume.pdf.js', 'u1');
    } catch (e: any) {
      expect(e.code).toBe('PDF_DOUBLE_EXTENSION');
    }
  });

  it('rejects files larger than 5MB', () => {
    const big = Buffer.alloc(5 * 1024 * 1024 + 1, 0x20);
    big[0] = 0x25; big[1] = 0x50; big[2] = 0x44; big[3] = 0x46; big[4] = 0x2d;
    const tail = Buffer.from('\n%%EOF\n', 'latin1');
    tail.copy(big, big.length - tail.length);
    try {
      validatePdfBuffer(big, 'resume.pdf', 'u1');
      throw new Error('expected fail');
    } catch (e: any) {
      expect(e.code).toBe('PDF_TOO_LARGE');
    }
  });

  it('rejects active-content tokens (/JavaScript, /OpenAction, /Launch, /EmbeddedFile)', () => {
    const samples = ['/JavaScript', '/OpenAction', '/Launch', '/EmbeddedFile'];
    for (const token of samples) {
      const buf = makeMinimalPdf(`\n${token} (x)\n`);
      try {
        validatePdfBuffer(buf, 'resume.pdf', 'u1');
        throw new Error(`expected ${token} to fail`);
      } catch (e: any) {
        expect(e.code).toBe('PDF_ACTIVE_CONTENT_BLOCKED');
      }
    }
  });

  it('rejects hex-escaped active-content name (#4A#53 for JS)', () => {
    // /JS can be obfuscated as /#4A#53
    const buf = makeMinimalPdf('\n/#4A#53 (alert(1))\n');
    try {
      validatePdfBuffer(buf, 'resume.pdf', 'u1');
      throw new Error('expected fail');
    } catch (e: any) {
      expect(e.code).toBe('PDF_ACTIVE_CONTENT_BLOCKED');
    }
  });
});
