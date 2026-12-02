import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ['pdf-parse'],
  // pdf-parse charge le worker de pdfjs dynamiquement : le traceur de fichiers ne le voit pas et Vercel
  // ne l'embarque pas (« Cannot find module .../pdf.worker.mjs »). On l'ajoute explicitement aux routes API.
  outputFileTracingIncludes: {
    '/api/**/*': ['./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs'],
  },
};

export default nextConfig;
