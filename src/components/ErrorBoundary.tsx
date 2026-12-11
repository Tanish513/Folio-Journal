import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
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
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('Folio Journal ErrorBoundary caught error:', error);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      let friendly = 'Something went wrong while loading or syncing your journal.';
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed && typeof parsed.error === 'string') {
          friendly = `Sync error (${parsed.operationType || 'operation'}): ${parsed.error}`;
        }
      } catch {
        if (this.state.message) {
          friendly = this.state.message;
        }
      }

      return (
        <div
          role="alert"
          className="min-h-screen flex items-center justify-center p-6"
          style={{ background: 'var(--paper)', color: 'var(--ink)' }}
        >
          <div
            className="max-w-lg w-full p-8 border"
            style={{ background: 'var(--paper-raised)', borderColor: 'var(--rule)' }}
          >
            <p className="font-mono-tabular text-xs uppercase tracking-wider mb-2" style={{ color: 'var(--vermilion-ink)' }}>
              Journal Interrupted
            </p>
            <h1 className="font-display text-3xl mb-3">Unable to complete that action</h1>
            <p className="text-sm mb-6" style={{ color: 'var(--ink-2)' }}>
              {friendly}
            </p>
            <button
              type="button"
              className="folio-btn-primary"
              onClick={() => window.location.reload()}
            >
              Reload journal
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
