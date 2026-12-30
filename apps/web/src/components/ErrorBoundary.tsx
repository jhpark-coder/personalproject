import React from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';
import { logger } from '../shared/lib/logger';
import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from './ui/card';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    logger.error('Uncaught UI render error:', error, errorInfo);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleGoHome = () => {
    this.setState({ hasError: false });
    window.location.hash = '#/';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh w-full items-center justify-center bg-slate-50 px-4 py-8">
          <Card className="w-full max-w-md border-slate-200 bg-white shadow-soft">
            <CardHeader className="space-y-2">
              <div className="flex size-11 items-center justify-center rounded-xl bg-red-50 text-red-600">
                <AlertTriangle className="size-6" />
              </div>
              <CardTitle className="text-xl font-black text-slate-950">
                화면을 표시하는 중 문제가 발생했습니다
              </CardTitle>
              <CardDescription>
                일시적인 오류일 수 있습니다. 페이지를 새로고침하거나 홈으로 이동해 주세요.
              </CardDescription>
            </CardHeader>
            <CardContent />
            <CardFooter className="flex gap-2">
              <Button type="button" className="flex-1" onClick={this.handleReload}>
                <RotateCcw className="size-4" />
                새로고침
              </Button>
              <Button type="button" variant="outline" className="flex-1" onClick={this.handleGoHome}>
                <Home className="size-4" />
                홈으로
              </Button>
            </CardFooter>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
