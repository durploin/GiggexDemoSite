import { Component, ReactNode } from 'react';
import { AlertCircle } from 'lucide-react';
import { Card } from '@/components/ui/card';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class MapErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error) {
    console.error('MapView Error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <Card className="w-full h-full flex items-center justify-center bg-destructive/10 p-4">
          <div className="text-center space-y-2">
            <AlertCircle className="h-8 w-8 text-destructive mx-auto" />
            <p className="text-sm text-destructive">
              Failed to load map. Please refresh the page or try again later.
            </p>
          </div>
        </Card>
      );
    }

    return this.props.children;
  }
}
