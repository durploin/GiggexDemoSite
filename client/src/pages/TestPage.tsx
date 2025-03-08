import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

function TestPage() {
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-2xl font-bold mb-4">PDF Viewer Test</h1>
      <div className="grid grid-cols-1 gap-8">
        {error && (
          <div className="text-red-500">{error}</div>
        )}
        <div>
          <h2 className="text-lg font-medium mb-2">PDF Document</h2>
          <div className="border rounded-lg p-4 bg-white">
            <div className="w-full h-[600px] overflow-hidden">
              <object
                data="/api/documents/273/view"
                type="application/pdf"
                className="w-full h-full"
              >
                <p>PDF cannot be displayed</p>
              </object>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default TestPage;