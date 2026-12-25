import { Component, ErrorInfo, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Terjadi gangguan saat memuat halaman.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('AppErrorBoundary caught error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#EAF0EC] dark:bg-[#0A130F] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-3xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] p-7 text-center space-y-4 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-[#064E3B] text-white flex items-center justify-center mx-auto font-extrabold text-lg">
              R
            </div>
            <h1 className="text-lg font-bold text-[#0F1E17] dark:text-white">
              Tampilan Mengalami Gangguan
            </h1>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-full bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold cursor-pointer"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);
