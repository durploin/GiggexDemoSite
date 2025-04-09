import { pdfjs } from "react-pdf";

// Configure PDF.js to use a CDN-hosted worker
// This resolves CORS and worker availability issues
pdfjs.GlobalWorkerOptions.workerSrc = 'https://unpkg.com/pdfjs-dist@4.8.69/build/pdf.worker.min.js';

// Initialize with the CMaps URL for international character support
pdfjs.GlobalWorkerOptions.workerPort = null;

export default function setupPdfWorker() {
  console.log("PDF.js worker configured with CDN source");
  return true;
}
