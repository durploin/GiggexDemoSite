import { useQuery } from "@tanstack/react-query";
import { DocumentPreview } from "@/components/DocumentPreview";
import path from 'path';
import pdf from 'pdf-poppler';

// Keep existing interfaces
interface LicenseResponse {
  url: string;
  mimeType: string;
}

interface CVResponse {
  url: string;
  thumbnailUrl: string | null;
  mimeType: string;
}

// Add function to convert PDF to image
async function convertPdfToImage() {
  const file = path.join(process.cwd(), 'attached_assets', 'Rude-1.pdf');

  const opts = {
    format: 'png',
    out_dir: path.join(process.cwd(), 'attached_assets'),
    out_prefix: 'rude1_page',
    page: 1  // Only convert first page
  };

  try {
    await pdf.convert(file, opts);
    return path.join(process.cwd(), 'attached_assets', 'rude1_page-1.png');
  } catch (error) {
    console.error('PDF conversion failed:', error);
    throw error;
  }
}

function TestPage() {
  const { data: pdfImage, isLoading: imageLoading, error: imageError } = useQuery({
    queryKey: ['pdf-first-page'],
    queryFn: convertPdfToImage
  });

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-2xl font-bold mb-4">PDF First Page Test</h1>

      <div className="grid grid-cols-1 gap-8">
        <div>
          <h2 className="text-lg font-medium mb-2">PDF First Page</h2>
          {imageLoading && <div className="p-4">Converting PDF...</div>}
          {imageError && <div className="p-4 text-red-500">Error: {imageError instanceof Error ? imageError.message : 'Failed to convert PDF'}</div>}
          {pdfImage && (
            <img 
              src={pdfImage} 
              alt="First page of PDF"
              className="max-w-full h-auto border rounded-md shadow-sm"
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default TestPage;