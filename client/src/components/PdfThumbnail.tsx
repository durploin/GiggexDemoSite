import { FC, useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { useToast } from '@/hooks/use-toast';
import { AlertCircle } from 'lucide-react';

interface PdfThumbnailProps {
  url: string;
  width?: number;
  onThumbnailGenerated?: (thumbnailUrl: string) => void;
  onError?: (error: string) => void;
}

export const PdfThumbnail: FC<PdfThumbnailProps> = ({ url, width = 96, onThumbnailGenerated, onError }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    const generateThumbnail = async () => {
      if (!url || !canvasRef.current) {
        console.error('Missing required props:', { url, canvasRef: !!canvasRef.current });
        return;
      }

      try {
        console.log('Starting PDF thumbnail generation for:', url);

        // Load the PDF document
        const loadingTask = pdfjsLib.getDocument({
          url,
          verbosity: pdfjsLib.VerbosityLevel.ERRORS
        });

        // Add progress callback
        loadingTask.onProgress = (progress: { loaded: number; total: number }) => {
          console.log('Loading progress:', progress);
        };

        const pdf = await loadingTask.promise;
        console.log('PDF loaded successfully, pages:', pdf.numPages);

        // Get the first page
        const page = await pdf.getPage(1);
        console.log('First page retrieved');

        // Calculate dimensions
        const viewport = page.getViewport({ scale: 1.0 });
        const scale = width / viewport.width;
        const scaledViewport = page.getViewport({ scale });

        // Setup canvas
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d', { alpha: false });

        if (!context) {
          throw new Error('Could not get canvas context');
        }

        canvas.width = scaledViewport.width;
        canvas.height = scaledViewport.height;

        // Render page
        const renderContext = {
          canvasContext: context,
          viewport: scaledViewport,
          enableWebGL: true
        };

        await page.render(renderContext).promise;
        console.log('Page rendered to canvas');

        // Generate thumbnail
        try {
          const thumbnailUrl = canvas.toDataURL('image/png');
          console.log('Thumbnail generated successfully');
          onThumbnailGenerated?.(thumbnailUrl);
          setIsLoading(false);
        } catch (dataUrlError) {
          console.error('Error converting canvas to data URL:', dataUrlError);
          const errorMessage = 'Failed to generate thumbnail image';
          onError?.(errorMessage);
          throw new Error(errorMessage);
        }

      } catch (error) {
        console.error('Error generating PDF thumbnail:', error);
        const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
        setError(error instanceof Error ? error : new Error(errorMessage));
        onError?.(errorMessage);
        toast({
          variant: "destructive",
          title: "Failed to generate thumbnail",
          description: errorMessage
        });
        setIsLoading(false);
      }
    };

    generateThumbnail();
  }, [url, width, onThumbnailGenerated, onError, toast]);

  if (error) {
    return (
      <div className="flex items-center gap-2 text-sm text-destructive">
        <AlertCircle className="h-4 w-4" />
        <span>Failed to generate thumbnail: {error.message}</span>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center w-full h-full min-h-[96px] bg-muted rounded-md">
        <div className="text-sm text-muted-foreground">Generating preview...</div>
      </div>
    );
  }

  return <canvas ref={canvasRef} className="hidden" />;
};

export default PdfThumbnail;