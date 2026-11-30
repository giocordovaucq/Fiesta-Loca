import React, { useEffect } from 'react';

export default function ToastAlert({ mensaje, error, info, onClose }) {
  useEffect(() => {
    if (!mensaje && !error && !info) return;
    const timer = setTimeout(() => {
      if (onClose) onClose();
    }, 7500);
    return () => clearTimeout(timer);
  }, [mensaje, error, info]);

  if (!mensaje && !error && !info) return null;

  const tipo = error ? 'error' : mensaje ? 'success' : 'info';
  const titulo = error ? 'Atención / Error' : mensaje ? 'Operación Exitosa' : 'Información';
  const texto = error || mensaje || info;
  const icono = error ? '⚠️' : mensaje ? '✅' : 'ℹ️';

  return (
    <div className="toast-floating-container" role="alert" aria-live="assertive">
      <div className={`toast-floating-card toast-${tipo}`}>
        <div className="toast-floating-icon">{icono}</div>
        <div className="toast-floating-body">
          <div className="toast-floating-title">{titulo}</div>
          <div className="toast-floating-text">{texto}</div>
        </div>
        {onClose && (
          <button
            type="button"
            className="toast-floating-close"
            onClick={onClose}
            aria-label="Cerrar alerta"
          >
            ✕
          </button>
        )}
      </div>
    </div>
  );
}
