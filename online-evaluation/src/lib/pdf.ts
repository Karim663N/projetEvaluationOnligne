import { createRequire } from 'module';
const require = createRequire(import.meta.url);

export async function extractPdfText(buffer: Buffer): Promise<string> {
  try {
    // Polyfill DOMMatrix for Node.js environments lacking it
    if (typeof globalThis.DOMMatrix === 'undefined') {
      // @ts-expect-error polyfill
      globalThis.DOMMatrix = class DOMMatrix {
        a = 1; b = 0; c = 0; d = 1; e = 0; f = 0;
        constructor() {}
      };
    }

    const pdfParse = require('pdf-parse');
    
    // Support both legacy pdf-parse and newer pdf-parse classes/functions
    if (typeof pdfParse === 'function') {
      const data = await pdfParse(buffer);
      return (data?.text || '').trim();
    } else if (pdfParse && typeof pdfParse.PDFParse === 'function') {
      const parser = new pdfParse.PDFParse({ data: buffer });
      const result = await parser.getText();
      return (result?.text ?? '').trim();
    } else {
      const parser = new pdfParse({ data: buffer });
      if (typeof parser.getText === 'function') {
        const result = await parser.getText();
        return (result?.text ?? '').trim();
      }
    }

    return '';
  } catch (err) {
    console.error('pdf-parse extraction error:', err);
    return '';
  }
}
