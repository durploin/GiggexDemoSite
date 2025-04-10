import { pdfjs } from "react-pdf";

// Set a CDN-hosted worker file that's compatible with the react-pdf version
// This is the most reliable approach as it avoids CORS and local loading issues
pdfjs.GlobalWorkerOptions.workerSrc = 'https://unpkg.com/pdfjs-dist@2.16.105/build/pdf.worker.min.js';

export default function setupPdfWorker() {
  console.log("PDF.js worker configured with CDN source:", pdfjs.GlobalWorkerOptions.workerSrc);
  return true;
}
