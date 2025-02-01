import { FC } from 'react';

function TestPage() {
  return (
    <div className="container mx-auto p-8">
      <h1 className="text-2xl font-bold mb-4">PDF First Page Test</h1>
      <div className="grid grid-cols-1 gap-8">
        <div>
          <h2 className="text-lg font-medium mb-2">PDF First Page</h2>
          <div className="border rounded-lg p-4 bg-white">
            <img
              src="/attached_assets/Rude-1.png"
              alt="First page of PDF"
              className="max-w-[200px] h-auto border rounded-md shadow-sm"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default TestPage;