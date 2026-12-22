import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = error.message || 'Something went wrong.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed && typeof parsed.error === 'string') {
        readable = parsed.error;
      }
    } catch {
      // keep raw message
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 bg-[#edebe6] text-[#141414] flex flex-col items-center justify-center p-6 text-center">
          <div className="max-w-sm border border-[#141414]/20 bg-[#f7f5f0] p-6 rounded-[6px]">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#0b3fa8] mb-2">
              Notice
            </p>
            <h1 className="font-hero-serif text-[24px] leading-tight mb-2">
              Something interrupted playback
            </h1>
            <p className="text-[12px] text-[#141414]/70 mb-5 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-[#141414] text-white font-mono text-[10px] uppercase tracking-[0.1em] rounded-[3px] cursor-pointer"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
