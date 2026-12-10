import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Error inesperado al renderizar la aplicación.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-white text-slate-900 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-xl border border-rose-200 bg-rose-50/50 p-6 space-y-3">
            <h1 className="text-base font-bold text-rose-900">
              No se pudo cargar la página
            </h1>
            <p className="text-xs text-rose-800">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="h-9 px-4 rounded-lg bg-[#0B3B5B] text-xs font-semibold text-white hover:bg-[#082c44]"
            >
              Recargar página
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
