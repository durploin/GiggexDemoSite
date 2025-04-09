import { pdfjs } from "react-pdf";

// Completely disable worker to avoid CORS issues
// This is the most compatible solution for our environment
pdfjs.GlobalWorkerOptions.workerSrc = '';

// Important: Disable the worker to allow PDF rendering in the main thread
// @ts-ignore - This property exists in the PDF.js library but may not be in the TypeScript definitions
pdfjs.disableWorker = true;

export default function setupPdfWorker() {
  console.log("PDF.js worker disabled for maximum compatibility");
  return true;
}
