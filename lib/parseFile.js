'use strict';

const path = require('path');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');

const SUPPORTED_EXTENSIONS = ['.pdf', '.docx', '.txt', '.md'];

class ParseError extends Error {
  constructor(message, statusCode = 422) {
    super(message);
    this.name = 'ParseError';
    this.statusCode = statusCode;
  }
}

function cleanText(value) {
  return value
    .replace(/\u0000/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{4,}/g, '\n\n\n')
    .trim();
}

async function parseResume(buffer, originalName) {
  if (!buffer || buffer.length === 0) {
    throw new ParseError('The uploaded file is empty.');
  }

  const ext = path.extname(originalName || '').toLowerCase();
  if (!SUPPORTED_EXTENSIONS.includes(ext)) {
    throw new ParseError('Unsupported file type. Please upload a PDF, DOCX, TXT, or MD file.');
  }
  if (buffer.length > 10 * 1024 * 1024) {
    throw new ParseError('That file is larger than 10 MB. Please upload a smaller file.', 413);
  }

  let text = '';
  let pages = null;

  if (ext === '.pdf') {
    if (buffer.subarray(0, 5).toString('latin1') !== '%PDF-') {
      throw new ParseError('That file is not a valid PDF.');
    }
    try {
      // pdf-parse's bundled pdf.js mishandles Node Buffer clones (pooled
      // memory with byte offsets), so hand it a plain, exact-size Uint8Array.
      const bytes = new Uint8Array(buffer.length);
      bytes.set(buffer);
      const result = await pdfParse(bytes);
      text = result.text || '';
      pages = result.numpages || null;
    } catch (error) {
      if (process.env.DEBUG_PARSE) console.error('[pdf-parse]', error);
      throw new ParseError('We could not read that PDF. It may be encrypted or damaged.');
    }
    if (text.replace(/\s/g, '').length < 40) {
      throw new ParseError(
        'This PDF looks like a scanned image (no selectable text). Please upload a text-based PDF or a DOCX file.'
      );
    }
  } else if (ext === '.docx') {
    if (buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
      throw new ParseError('That file is not a valid DOCX document.');
    }
    try {
      const result = await mammoth.extractRawText({ buffer });
      text = result.value || '';
    } catch (error) {
      throw new ParseError('We could not read that DOCX file. Please re-save it and try again.');
    }
    if (text.replace(/\s/g, '').length < 40) {
      throw new ParseError('This document does not contain enough selectable text.');
    }
  } else {
    text = buffer.toString('utf8');
    if (text.includes('\uFFFD')) {
      // Fall back to a Windows-friendly encoding for legacy text files.
      text = buffer.toString('latin1');
    }
    if (text.replace(/\s/g, '').length < 40) {
      throw new ParseError('This text file does not contain enough content.');
    }
  }

  text = cleanText(text).slice(0, 120000);

  return {
    text,
    pages,
    extension: ext,
    fileSize: buffer.length,
    fileName: path.basename(originalName || 'resume').slice(0, 180),
  };
}

module.exports = {
  SUPPORTED_EXTENSIONS,
  ParseError,
  parseResume,
  cleanText,
};
