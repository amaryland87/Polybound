import React, { useMemo, useState } from 'react';
import Modal from './Modal';
import { Progress } from '../utils/storage';
import { addFriendScores, loadFriends, parseShared, saveFriends, weeklyBoard } from '../utils/weekly';

const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

// This week's daily challenge scores for you and the friends whose results you've pasted in
const WeeklyBoard: React.FC<{ progress: Progress; onClose?: () => void; page?: boolean }> = ({ progress, onClose, page }) => {
  const [friends, setFriends] = useState(loadFriends);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const rows = useMemo(() => weeklyBoard(progress, friends), [progress, friends]);

  const add = () => {
    const scores = parseShared(text);
    if (!name.trim()) return setError('Give your friend a name.');
    if (!scores) return setError("That doesn't look like a shared Polybound Daily result.");
    const next = addFriendScores(friends, name, scores);
    saveFriends(next);
    setFriends(next);
    setAdding(false);
    setName('');
    setText('');
    setError(null);
  };

  const remove = (who: string) => {
    const next = friends.filter(f => f.name !== who);
    saveFriends(next);
    setFriends(next);
  };

  const paste = async () => {
    try {
      setText(await navigator.clipboard.readText());
    } catch {
      setError('Paste the result into the box below.');
    }
  };

  return (
    <Modal title="This Week" onClose={onClose} page={page}>
      <p className="text-[13px] text-slate-200 mb-3 text-center">Best daily score each day, Monday to Sunday. Everyone plays the same boards.</p>
      <div className="overflow-x-auto -mx-1 px-1">
        <table className="w-full text-[13px] font-bold text-white border-separate border-spacing-y-1.5">
          <thead>
            <tr className="text-[11px] text-slate-300">
              <th className="text-left font-extrabold pl-2">#</th>
              <th className="text-left font-extrabold">Player</th>
              {DAYS.map((d, i) => <th key={i} className="w-7 font-extrabold">{d}</th>)}
              <th className="text-right font-extrabold pr-2">Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.name} className={r.you ? 'bg-white/20' : 'bg-white/8'}>
                <td className="pl-2 py-1.5 rounded-l-xl font-display text-base">{i + 1}</td>
                <td className="max-w-[110px]">
                  <div className="flex items-center gap-0.5 min-w-0">
                    <span className="truncate">{r.name}</span>
                    {!r.you && (
                      <button
                        onClick={() => remove(r.name)}
                        className="inline-flex items-center justify-center p-2 -mr-1 min-w-[36px] min-h-[36px] shrink-0 text-white/60 hover:text-white"
                        aria-label={`Remove ${r.name}`}
                      >
                        ×
                      </button>
                    )}
                  </div>
                </td>
                {r.days.map((s, d) => <td key={d} className={`text-center ${s === null ? 'text-white/30' : ''}`}>{s ?? '·'}</td>)}
                <td className="pr-2 rounded-r-xl text-right font-display text-base">{r.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {adding ? (
        <div className="mt-3 space-y-2">
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Friend's name" maxLength={20}
            className="w-full px-3 py-2 rounded-xl bg-white text-[#2b2272] font-bold text-sm" />
          <textarea value={text} onChange={e => setText(e.target.value)} rows={4} placeholder="Paste the result they shared"
            className="w-full px-3 py-2 rounded-xl bg-white text-[#2b2272] font-bold text-xs" />
          {error && <p className="text-[12px] font-bold text-[#ffd0d6]" role="alert">{error}</p>}
          <div className="flex gap-2">
            <button onClick={paste} className="btn3d btn-white flex-1 py-2 rounded-xl font-display text-sm">PASTE</button>
            <button onClick={add} className="btn3d btn-green flex-1 py-2 rounded-xl font-display text-sm">ADD</button>
            <button onClick={() => { setAdding(false); setError(null); }} className="btn3d btn-indigo px-3 py-2 rounded-xl font-display text-sm">CANCEL</button>
          </div>
        </div>
      ) : (
        <button onClick={() => setAdding(true)} className="btn3d btn-green w-full mt-3 py-2.5 rounded-2xl font-display text-lg">ADD A FRIEND'S RESULT</button>
      )}
      <p className="mt-3 text-[11px] text-slate-300 text-center">Friends share their daily result from the end screen; paste it here to add their week. Each share carries their whole week so far.</p>
    </Modal>
  );
};

export default WeeklyBoard;
