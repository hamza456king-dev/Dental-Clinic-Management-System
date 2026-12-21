import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
  fallbackTitleEn?: string;
  fallbackMessage?: string;
  fallbackMessageEn?: string;
  lang?: 'ar' | 'en';
  compact?: boolean;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public override state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Unexpected rendering error',
    };
  }

  public override componentDidCatch(error: Error, info: ErrorInfo): void {
    // Log minimal structured context without exposing patient data
    console.error(
      JSON.stringify({
        ts: new Date().toISOString(),
        level: 'error',
        event: 'ui_error_boundary_caught',
        name: error.name,
        message: error.message,
        componentStack: info.componentStack?.split('\n').slice(0, 5).join(' | ') || '',
      }),
    );
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onReset?.();
  };

  public override render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isAr = (this.props.lang ?? 'ar') === 'ar';
    const title = isAr
      ? (this.props.fallbackTitle ?? 'حدث خطأ غير متوقع في عرض هذه الواجهة')
      : (this.props.fallbackTitleEn ?? 'An unexpected error occurred in this view');
    const message = isAr
      ? (this.props.fallbackMessage ?? 'تم عزل الخطأ لحماية جلستك وبقية التبويبات. يمكنك إعادة المحاولة الآن.')
      : (this.props.fallbackMessageEn ?? 'The error was isolated to protect your session and other tabs. You can retry now.');

    if (this.props.compact) {
      return (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-6 text-center space-y-3"
        >
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-[var(--color-text-main)]">{title}</h3>
            <p className="text-xs text-[var(--color-text-muted)] max-w-md mx-auto">{message}</p>
          </div>
          <button
            type="button"
            onClick={this.handleReset}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-primary)] px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {isAr ? 'إعادة المحاولة' : 'Retry'}
          </button>
        </div>
      );
    }

    return (
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        className="flex min-h-[60vh] items-center justify-center p-6"
      >
        <div className="w-full max-w-md rounded-2xl border border-rose-500/30 bg-[var(--color-surface)] p-8 text-center shadow-sm space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-bold text-[var(--color-text-main)]">{title}</h2>
            <p className="text-xs leading-relaxed text-[var(--color-text-muted)]">{message}</p>
          </div>
          <div className="flex items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-primary)] px-4 py-2.5 text-xs font-semibold text-white transition hover:opacity-90"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {isAr ? 'إعادة المحاولة' : 'Try Again'}
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl border border-[var(--color-border)] px-4 py-2.5 text-xs font-semibold text-[var(--color-text-main)] transition hover:bg-[var(--color-surface-subtle)]"
            >
              {isAr ? 'تحديث الصفحة' : 'Reload Page'}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
