import React, { useCallback, useEffect, useRef, useState } from 'react';
import PageTitle from './PageTitle';
import { TabIconId } from './TabIcons';

// Dialog shell: focuses itself while open, closes on Escape or a click outside, then hands focus back.
// With `page`, the same panel renders in place as a full tab page on the menu, with no overlay or close button.
// A page shows `icon` and `subtitle` in its title; a dialog keeps the ribbon title.
const Modal: React.FC<{
  title: string; onClose?: () => void; children: React.ReactNode; footer?: React.ReactNode; page?: boolean;
  icon?: TabIconId; subtitle?: React.ReactNode;
}> = ({
  title, onClose = () => {}, children, footer, page = false, icon, subtitle,
}) => {
  const closeRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollDown, setCanScrollDown] = useState(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const id = `modal-${title.replace(/\W+/g, '-').toLowerCase()}`;

  const updateScrollFade = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollDown(el.scrollHeight - el.clientHeight - el.scrollTop > 8);
  }, []);

  useEffect(() => {
    if (page) return;
    updateScrollFade();
    const el = scrollRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(updateScrollFade);
    ro.observe(el);
    return () => ro.disconnect();
  }, [page, updateScrollFade]);

  useEffect(() => {
    if (page) return;
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) {
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      previous?.focus();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (page) {
    return (
      <section aria-labelledby={id} className="relative w-full max-w-lg mx-auto text-left rise-in">
        {icon ? (
          <PageTitle id={id} icon={icon} title={title} subtitle={subtitle} />
        ) : (
          <h2 id={id} className="font-display text-[26px] text-white txt-pop px-1 mb-3">{title}</h2>
        )}
        <div className="panel rounded-[28px] p-4 sm:p-6">
          {children}
          {footer}
        </div>
      </section>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[200] isolate flex items-center justify-center px-4 bg-[#160f46]/80 backdrop-blur-sm overscroll-contain"
      style={{
        height: '100dvh',
        paddingTop: 'calc(env(safe-area-inset-top, 0px) + 28px)',
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)',
      }}
      onClick={onClose}
    >
      <div role="dialog" aria-modal="true" aria-labelledby={id}
        className="relative w-full max-w-lg panel rounded-[28px] max-h-full flex flex-col pop-in text-left" onClick={e => e.stopPropagation()}>
        <div className="absolute -top-5 left-1/2 -translate-x-1/2 z-10">
          <h2 id={id} className="ribbon font-display text-2xl text-white txt-pop whitespace-nowrap">{title}</h2>
        </div>
        <button ref={closeRef} onClick={onClose} className="btn3d btn-red btn-icon !w-11 !h-11 !rounded-full absolute -top-3 -right-2 z-10" aria-label="Close">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={4} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
        <div
          ref={scrollRef}
          onScroll={updateScrollFade}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y no-scrollbar rounded-[26px] p-5 pt-9 pb-6 sm:p-6 sm:pt-10"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {children}
          {footer}
        </div>
        {canScrollDown && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-10 rounded-b-[26px] bg-gradient-to-t from-[#3a2fae] via-[#3a2fae]/70 to-transparent transition-opacity duration-200"
          />
        )}
      </div>
    </div>
  );
};

export default Modal;
