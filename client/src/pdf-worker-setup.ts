import { pdfjs } from 'react-pdf';

// Initialize PDF.js worker directly
export function setupPdfWorker() {
  // Self-hosted fallback
  try {
    // Try to use local worker
    const workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.js', import.meta.url);
    pdfjs.GlobalWorkerOptions.workerSrc = workerSrc.toString();
  } catch (e) {
    console.error('Failed to set up PDF.js worker:', e);
    // Use a static path as fallback
    pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.js';
  }
}

export default setupPdfWorker;
