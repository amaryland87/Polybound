import React, { useEffect, useRef } from 'react';
import { BOOSTERS } from '../utils/boosters';

// Tiny board snippets showing when your own squares may touch along an edge
const Mini: React.FC<{ title: string; ok: boolean; core: [number, number][]; cells: [number, number][]; edge?: [number, number, number, number] }> = ({
  title, ok, core, cells, edge,
}) => {
  const U = 14;
  return (
    <figure className="flex flex-col items-center gap-1 text-center">
      <svg viewBox={`0 0 ${4 * U} ${3 * U}`} width={4 * U * 1.6} height={3 * U * 1.6} aria-hidden>
        {Array.from({ length: 12 }, (_, i) => {
          const x = i % 4, y = Math.floor(i / 4);
          const inCore = core.some(([cx, cy]) => cx === x && cy === y);
          return <rect key={i} x={x * U + 1} y={y * U + 1} width={U - 2} height={U - 2} rx={2.5}
            fill={inCore ? 'rgba(255,210,63,0.3)' : 'rgba(28,21,82,0.6)'} stroke={inCore ? '#ffd23f' : 'none'} strokeWidth={0.6} />;
        })}
        {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x * U + 1} y={y * U + 1} width={U - 2} height={U - 2} rx={2.5} fill="#ff3d5a" stroke="#b0102e" strokeWidth={0.8} />)}
        {edge && <line x1={edge[0] * U} y1={edge[1] * U} x2={edge[2] * U} y2={edge[3] * U} stroke={ok ? '#34d399' : '#f87171'} strokeWidth={2.2} strokeLinecap="round" />}
      </svg>
      <figcaption className={`text-[11px] font-extrabold leading-tight ${ok ? 'text-[#a6f07a]' : 'text-[#ffb3bd]'}`}>{ok ? '✓' : '✗'} {title}</figcaption>
    </figure>
  );
};

// onTutorial is left out where starting the tutorial isn't possible (online games, lessons)
const RulesModal: React.FC<{ onClose: () => void; onTutorial?: () => void }> = ({ onClose, onTutorial }) => {
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Focus the dialog while it's open, close on Escape, then hand focus back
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
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center px-4 bg-[#1c1552]/70 backdrop-blur-sm fade-in"
      style={{
        paddingTop: 'calc(env(safe-area-inset-top, 0px) + 28px)',
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)',
      }}
      onClick={onClose}
    >
      <div role="dialog" aria-modal="true" aria-labelledby="rules-title"
        className="relative w-full max-w-lg panel rounded-[28px] modal-panel flex flex-col pop-in" onClick={e => e.stopPropagation()}>
        <div className="absolute -top-5 left-1/2 -translate-x-1/2 z-10">
          <h2 id="rules-title" className="ribbon font-display text-2xl text-white txt-pop whitespace-nowrap">How to Play</h2>
        </div>
        <button ref={closeRef} onClick={onClose} className="btn3d btn-red btn-icon !w-11 !h-11 !rounded-full absolute -top-3 -right-2 z-10" aria-label="Close rules">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={4} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
        <div className="modal-scroll p-5 pt-10 sm:p-6 sm:pt-10">
        <div className="space-y-4 text-slate-100 text-sm leading-relaxed font-semibold">
          {onTutorial && (
            <button onClick={onTutorial}
              className="w-full flex items-center justify-between gap-3 p-3 rounded-2xl bg-white/10 hover:bg-white/15 shadow-[inset_0_0_0_2px_rgba(255,255,255,0.25)] text-left">
              <span>New here? <b className="underline underline-offset-2">Play the interactive tutorial</b></span>
              <span aria-hidden className="font-display text-lg">→</span>
            </button>
          )}
          <section>
            <h3 className="rule-h">Starting</h3>
            <p>Your first piece must touch your home row: <span className="font-extrabold text-[#ff8a9a]">Crimson</span> starts on the bottom row, <span className="font-extrabold text-[#7cc8ff]">Cobalt</span> on the top row.</p>
          </section>
          <section>
            <h3 className="rule-h">Placement</h3>
            <p>Every new piece must touch one of your own pieces <b>corner to corner</b>, and may not share a side with your own pieces. Diamond markers show where you can connect. Touching your opponent's pieces is always fine.</p>
          </section>
          <section className="p-3 rounded-2xl bg-[#ffd23f]/15 shadow-[inset_0_0_0_2px_rgba(255,210,63,0.5)]">
            <h3 className="rule-h !text-[#ffd23f]">The Core (gold 4×4 in the middle)</h3>
            <p className="mb-2"><b>The Core is worth double, and it's the only place your pieces can sit side by side.</b></p>
            <ul className="list-disc pl-5 space-y-1 mb-3">
              <li><b>Double points:</b> every square there scores +1 on top of the usual +1.</li>
              <li><b>Side by side:</b> two of your squares may share a side only when <i>both</i> are inside the Core. A square just outside still can't touch your piece inside.</li>
              <li><b>Still connected:</b> each new piece still needs a corner touch with one of your squares.</li>
            </ul>
            <div className="grid grid-cols-3 gap-2">
              <Mini title="Both in the Core" ok core={[[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [1, 1], [2, 1], [3, 1], [0, 2], [1, 2], [2, 2], [3, 2]]}
                cells={[[1, 1], [2, 1]]} edge={[2, 1, 2, 2]} />
              <Mini title="One in, one out" ok={false} core={[[2, 0], [3, 0], [2, 1], [3, 1], [2, 2], [3, 2]]}
                cells={[[1, 1], [2, 1]]} edge={[2, 1, 2, 2]} />
              <Mini title="Outside" ok={false} core={[]} cells={[[1, 1], [2, 1]]} edge={[2, 1, 2, 2]} />
            </div>
            <p className="text-xs text-slate-200 mt-2">When a move doesn't fit, the board marks the edge that's the problem in red.</p>
          </section>
          <section className="p-3 rounded-2xl bg-[#c29cff]/20 shadow-[inset_0_0_0_2px_rgba(194,156,255,0.55)]">
            <h3 className="rule-h !text-[#e3d2ff]">Bridge pieces</h3>
            <p>Two pieces have dashed <b>bridge</b> squares. A bridge square can hop over any piece, yours or your opponent's, or <b>water</b> to reach the other side (solid <b>rocks</b> block even bridges). It doesn't capture the square; whoever had it keeps it. A bridge square that is hopping something may touch your own pieces along an edge. Bridge squares never count as connections: only solid squares can touch your home row or link to your pieces corner to corner, and later pieces can't link to your bridge squares either. A bridge square you own keeps a dashed white outline so you can spot it.</p>
          </section>
          <section>
            <h3 className="rule-h">Rocks (daily challenge)</h3>
            <p>Daily challenge boards have grey rocks. Nobody can place on them, and they count as a wall when enclosing a piece.</p>
          </section>
          <section className="p-3 rounded-2xl bg-[#6fd3ff]/15 shadow-[inset_0_0_0_2px_rgba(111,211,255,0.45)]">
            <h3 className="rule-h !text-[#9be2ff]">Boosters (campaign)</h3>
            <p className="mb-2.5">Boosters unlock as you play through the campaign map and can be earned from 3★ clears, the Daily Spin Wheel, or bought in the Shop. They are only usable in campaign levels.</p>
            <ul className="space-y-2">
              {BOOSTERS.map(b => (
                <li key={b.id} className="flex items-start gap-2.5 p-2 rounded-xl bg-[#1b1250]/45">
                  <img src={b.image} alt="" aria-hidden draggable={false} className="w-9 h-9 shrink-0 rounded-lg" />
                  <div className="min-w-0 flex-1 leading-snug">
                    <div className="font-display text-[14px] text-white">{b.name}</div>
                    <p className="text-[12.5px] text-slate-200">{b.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h3 className="rule-h">Turns & ending</h3>
            <p>If you have no legal move your turn is skipped and your opponent keeps playing. The game ends when neither player can move, when someone resigns, or when a clock runs out.</p>
          </section>
          <section>
            <h3 className="rule-h">Scoring</h3>
            <ul className="list-disc pl-5 space-y-1">
              <li><b>+1</b> for each square you place on the board.</li>
              <li><b>+1</b> more for each of your squares in the Core, so Core squares count double.</li>
              <li><b>+2</b> for each opponent piece that ends up enclosed, with every edge touching a square, a rock or the board edge. With hints on, a dashed <b>+2</b> marks the last open side of a piece. If you close in one of <i>your</i> pieces yourself, it's sealed and nobody scores it. But leave it one open side and your opponent can fill that gap for <b>+2</b>.</li>
              <li><b>+3</b> bonus for placing all of your pieces.</li>
            </ul>
          </section>
          <section>
            <h3 className="rule-h">Controls</h3>
            <ol className="space-y-2">
              {[
                <>Drag a piece from your tray onto the board, or tap a piece and then a square.</>,
                <>Drag it to adjust. Tap it to rotate.</>,
                <>Press <b>Confirm</b> to lock it in.</>,
              ].map((step, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="shrink-0 w-6 h-6 rounded-full bg-white text-[#3b2fae] font-display text-sm leading-6 text-center shadow-[0_2px_0_#a3aae6]">{i + 1}</span>
                  <span className="pt-0.5">{step}</span>
                </li>
              ))}
            </ol>
            {/* Shortcuts only matter with a keyboard, so phones and tablets skip them */}
            <div className="[@media(pointer:coarse)]:hidden mt-4 well rounded-2xl p-3">
              <h4 className="font-display text-[13px] text-slate-200 mb-2">Keyboard shortcuts</h4>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 items-center text-[13px]">
                {([
                  [['R'], 'Rotate (or right-click)'],
                  [['F'], 'Flip'],
                  [['← ↑ ↓ →'], 'Move the piece'],
                  [['Enter'], 'Confirm'],
                  [['Esc'], 'Cancel'],
                  [['U'], 'Undo'],
                  [['H'], 'Hints on or off'],
                  [['Tab', 'Space'], 'Pick a piece from your tray'],
                ] as [string[], string][]).map(([keys, action]) => (
                  <React.Fragment key={action}>
                    <dt className="flex gap-1">{keys.map(k => <kbd key={k} className="key">{k}</kbd>)}</dt>
                    <dd>{action}</dd>
                  </React.Fragment>
                ))}
              </dl>
            </div>
            <p className="mt-3 text-xs text-slate-200">Crimson squares carry a dot and Cobalt squares a ring, so you can tell them apart without colour.</p>
          </section>
        </div>
        <button onClick={onClose} className="btn3d btn-green w-full mt-6 py-3 font-display text-2xl rounded-2xl">GOT IT!</button>
        </div>
      </div>
    </div>
  );
};

export default RulesModal;
