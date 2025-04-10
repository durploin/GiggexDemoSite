import { pdfjs } from "react-pdf";

// Set a CDN-hosted worker file with EXACTLY the same version as the API
// react-pdf is using pdfjs-dist version 4.8.69
pdfjs.GlobalWorkerOptions.workerSrc = 'https://unpkg.com/pdfjs-dist@4.8.69/build/pdf.worker.min.js';

export default function setupPdfWorker() {
  console.log("PDF.js worker configured with matched version 4.8.69");
  return true;
}
