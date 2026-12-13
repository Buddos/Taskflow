import { useEffect } from 'react';

export default function Modal({ open, title, onClose, children }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        display: 'grid',
        placeItems: 'center',
        padding: '1rem',
        background: 'rgba(15, 23, 42, .48)',
      }}
    >
      <section
        className="page-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        style={{ width: 'min(100%, 480px)', boxShadow: '0 24px 64px rgba(15, 40, 80, .24)' }}
      >
        <header className="section-head">
          <h2 id="modal-title">{title}</h2>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="Close dialog">
            <i className="fas fa-xmark" aria-hidden="true" />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}