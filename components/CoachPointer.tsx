import React, { useEffect, useState } from 'react';

// A bouncing arrow and speech bubble pointing down at an on-screen control, for the lessons.
// `target` is a CSS selector; the pointer follows the element as the layout moves and hides while it's missing.
// `align` 'left' grows the bubble leftward from the arrow, to keep it off things to the right.
const CoachPointer: React.FC<{ target: string; text: string; align?: 'center' | 'left' }> = ({ target, text, align = 'center' }) => {
  const [rect, setRect] = useState<{ left: number; top: number; width: number; height: number } | null>(null);

  useEffect(() => {
    let last = '';
    const measure = () => {
      const el = document.querySelector(target);
      const r = el?.getBoundingClientRect();
      const next = r && r.width > 0 ? { left: r.left, top: r.top, width: r.width, height: r.height } : null;
      const key = next ? `${Math.round(next.left)},${Math.round(next.top)},${Math.round(next.width)},${Math.round(next.height)}` : '';
      if (key !== last) {
        last = key;
        setRect(next);
      }
    };
    measure();
    // The tray scrolls and the layout settles after picking a piece, so keep checking while shown
    const id = window.setInterval(measure, 120);
    window.addEventListener('resize', measure);
    return () => {
      clearInterval(id);
      window.removeEventListener('resize', measure);
    };
  }, [target]);

  if (!rect) return null;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const cx = rect.left + rect.width / 2;
  const ARROW = 34;
  const BUBBLE = 180;
  const bubbleLeft = Math.max(8, Math.min(vw - BUBBLE - 8, align === 'left' ? cx + 26 - BUBBLE : cx - BUBBLE / 2));
  const pad = 4;

  return (
    <div className="fixed inset-0 pointer-events-none z-[45]" aria-hidden>
      {/* Pulsing ring around the control */}
      <div className="absolute rounded-2xl coach-ring"
        style={{ left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }} />
      <div className="absolute coach-bob" style={{ left: 0, top: 0, width: vw, height: vh }}>
        <div className={`absolute flex ${align === 'left' ? 'justify-end' : 'justify-center'}`} style={{ left: bubbleLeft, width: BUBBLE, bottom: vh - rect.top + pad + ARROW + 2 }}>
          <div className="pop-in px-3 py-1.5 rounded-2xl font-display text-[14px] leading-tight text-center whitespace-nowrap text-[#3b2fae] bg-white border-[2.5px] border-[#ffbe0b] shadow-[0_4px_0_#c27a00,0_10px_22px_rgba(20,8,70,0.35)]">
            {text}
          </div>
        </div>
        <svg className="absolute" width={30} height={ARROW} viewBox="0 0 30 34"
          style={{ left: cx - 15, top: rect.top - pad - ARROW - 1 }}>
          <path d="M10 2h10v15h7L15 32 3 17h7z" fill="#ffbe0b" stroke="#1b1250" strokeWidth={2.5} strokeLinejoin="round" />
          <path d="M12.5 5h3v12" fill="none" stroke="white" strokeWidth={2} strokeLinecap="round" opacity={0.7} />
        </svg>
      </div>
    </div>
  );
};

export default CoachPointer;
