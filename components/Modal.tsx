import React, { useEffect, useRef } from 'react';

// Dialog shell: focuses itself while open, closes on Escape or a click outside, then hands focus back
const Modal: React.FC<{ title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode }> = ({
  title, onClose, children, footer,
}) => {
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const id = `modal-${title.replace(/\W+/g, '-').toLowerCase()}`;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      previous?.focus();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md fade-in" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby={id}
        className="w-full max-w-lg glass-card p-5 sm:p-6 rounded-3xl border border-white/15 max-h-[90vh] overflow-y-auto pop-in text-left" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-4">
          <h2 id={id} className="text-xl font-orbitron font-bold text-white uppercase">{title}</h2>
          <button ref={closeRef} onClick={onClose} className="text-slate-400 hover:text-white" aria-label="Close">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        {children}
        {footer}
      </div>
    </div>
  );
};

export default Modal;
