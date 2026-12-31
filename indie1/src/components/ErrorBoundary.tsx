import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let display = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed.error) display = parsed.error;
    } catch {
      // Plain error message
    }
    return { hasError: true, message: display };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Indie ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFD] px-5 py-12 text-center text-[#172E4D]">
          <div className="w-full max-w-md rounded-2xl border border-[#DCE4EE] bg-white p-8 shadow-sm">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#FFF4EC] text-[#F47B35]">
              <AlertCircle className="h-6 w-6" />
            </div>
            <h1 className="mt-4 font-display text-2xl font-bold">
              Something tripped up
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#4A5F7A]">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl border-b-[2px] border-[#C95C1E] bg-[#F47B35] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#E06823] cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Reload Indie</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
