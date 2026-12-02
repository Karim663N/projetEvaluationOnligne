// Extraction du texte d'un PDF (CV) avec pdf-parse (pdfjs-dist).
// pdfjs attend des API du navigateur (DOMMatrix, ImageData, Path2D) des le chargement du module. En local, il les
// emprunte a @napi-rs/canvas ; sur Vercel ce paquet n'est pas embarque et le chargement echoue
// (« DOMMatrix is not defined »). On installe donc des substituts minimaux, suffisants pour l'extraction de texte
// (aucun rendu graphique), puis on charge pdf-parse dynamiquement, apres ces substituts.

function installCanvasGlobals() {
  const g = globalThis as Record<string, unknown>;
  if (typeof g.DOMMatrix === 'undefined') {
    g.DOMMatrix = class DOMMatrix {
      a = 1; b = 0; c = 0; d = 1; e = 0; f = 0;
      constructor(init?: number[]) {
        if (Array.isArray(init) && init.length >= 6) [this.a, this.b, this.c, this.d, this.e, this.f] = init;
      }
      multiplySelf() { return this; }
      preMultiplySelf() { return this; }
      translate() { return this; }
      scale() { return this; }
      invertSelf() { return this; }
    };
  }
  if (typeof g.ImageData === 'undefined') {
    g.ImageData = class ImageData {
      constructor(public data: unknown, public width = 0, public height = 0) {}
    };
  }
  if (typeof g.Path2D === 'undefined') {
    g.Path2D = class Path2D {
      addPath() {}
      moveTo() {}
      lineTo() {}
      closePath() {}
      rect() {}
      bezierCurveTo() {}
      quadraticCurveTo() {}
    };
  }
}

export async function extractPdfText(buffer: Buffer): Promise<string> {
  installCanvasGlobals();
  const { PDFParse } = await import('pdf-parse');
  const parser = new PDFParse({ data: buffer });
  const result = await parser.getText();
  return (result.text ?? '').trim();
}
