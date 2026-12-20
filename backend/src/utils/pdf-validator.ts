/**
 * pdf-validator.ts
 * PDF magic-byte validation helper
 * Validates that a binary buffer starts with the PDF magic bytes "%PDF-"
 * Used by Cloudinary resume upload to ensure PDF-only resumes
 */

export const checkPDFMagicBytes = (buffer: Buffer | string): boolean => {
  const pdfPrefix = '%PDF-';
  const bufferStr = buffer instanceof Buffer ? buffer.toString('utf8') : String(buffer);

  // Check if the buffer starts with the PDF magic bytes
  if (bufferStr.startsWith(pdfPrefix)) {
    return true;
  }

  // Also check binary start if it's a Buffer
  if (Buffer.isBuffer(buffer)) {
    const magicBytes = buffer.subarray(0, 5);
    const expectedMagic = Buffer.from('%PDF-'.split('').map(c => c.charCodeAt(0)));
    return magicBytes.equals(expectedMagic);
  }

  return false;
};

/**
 * Legacy function for backward compatibility
 * Validates that a file path or buffer contains valid PDF content
 */
export const validatePDF = (filePathOrBuffer: string | Buffer): {
  valid: boolean;
  error?: string;
} => {
  try {
    const isValid = checkPDFMagicBytes(filePathOrBuffer);

    if (isValid) {
      return { valid: true };
    }

    return {
      valid: false,
      error: 'File is not a valid PDF. Must start with "%PDF-" magic bytes.',
    };
  } catch (error) {
    return {
      valid: false,
      error: 'Error validating PDF file',
    };
  }
};