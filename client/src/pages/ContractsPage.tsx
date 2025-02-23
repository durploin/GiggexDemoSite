import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export default function ContractsPage() {
  return (
    <div className="container mx-auto py-6 space-y-6">
      <Card>
        <CardContent className="p-6">
          <div className="flex justify-between items-center mb-6">
            <h1 className="text-2xl font-semibold">My Contracts</h1>
            <Button variant="outline">
              Download All
            </Button>
          </div>
          
          <div className="space-y-4">
            {/* TODO: Add contracts list here */}
            <p className="text-muted-foreground">No contracts found.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
