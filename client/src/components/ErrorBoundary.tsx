import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw, AlertTriangle } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  isChunkError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, isChunkError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    const msg = error?.message || 'Error inesperado en la aplicación';
    const isChunk =
      /dynamically imported module|Loading chunk|Importing a module script failed|Failed to fetch/i.test(
        msg,
      );
    return { hasError: true, isChunkError: isChunk, message: msg };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack);
    // Si es un error de chunk desactualizado tras un deploy, recargar una sola vez automáticamente
    if (this.state.isChunkError) {
      try {
        const key = 'loa_chunk_reload_at';
        const last = Number(sessionStorage.getItem(key) || '0');
        if (Date.now() - last > 15_000) {
          sessionStorage.setItem(key, String(Date.now()));
          window.location.reload();
        }
      } catch {
        // ignore
      }
    }
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[var(--loa-bg)] px-4">
        <div className="max-w-md w-full rounded-2xl bg-[var(--loa-surface)] border border-[var(--loa-border)] p-6 text-center shadow-lg">
          <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <AlertTriangle size={24} />
          </div>
          <h2 className="text-[17px] font-semibold text-[var(--loa-text)]">
            {this.state.isChunkError
              ? 'Nueva versión disponible'
              : 'Algo salió mal al mostrar esta pantalla'}
          </h2>
          <p className="mt-1.5 text-[13px] text-[var(--loa-text-secondary)]">
            {this.state.isChunkError
              ? 'El sistema se actualizó recientemente. Recarga la página para cargar los archivos nuevos.'
              : 'Puedes recargar la página para continuar trabajando sin perder tus datos guardados.'}
          </p>
          <button
            type="button"
            onClick={this.handleReload}
            className="mt-5 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#111318] dark:bg-white text-white dark:text-[#111318] text-[13.5px] font-medium hover:opacity-90 transition-opacity cursor-pointer"
          >
            <RefreshCw size={15} />
            Recargar página
          </button>
        </div>
      </div>
    );
  }
}
