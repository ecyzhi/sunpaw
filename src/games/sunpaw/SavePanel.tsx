// Settings: take your progress to another device as a code or a file (transfer.ts).

import { useRef, useState } from 'react';
import type { Run, Stats } from './engine';
import { floorOf } from './engine';
import { goalsDone } from './meta';
import { pack, unpack, type Progress } from './transfer';

export function SavePanel({ run, stats, onLoad }: { run: Run | null; stats: Stats; onLoad: (p: Progress) => void }) {
  const [note, setNote] = useState('');
  const [code, setCode] = useState('');
  const [found, setFound] = useState<Progress | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);

  const copy = async () => {
    const text = await pack({ run, stats });
    try {
      await navigator.clipboard.writeText(text);
      setNote('Copied. On the other device, open Settings here and paste it below.');
    } catch {
      // No clipboard: show the code to copy by hand.
      setCode(text);
      setFound(null);
      setNote('Copy the code in the box below.');
      requestAnimationFrame(() => box.current?.select());
    }
  };
  const download = async () => {
    const url = URL.createObjectURL(new Blob([await pack({ run, stats })], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sunpaw-save.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setNote('Saved as sunpaw-save.txt.');
  };
  const read = async (text: string) => {
    setFound(null);
    try {
      setFound(await unpack(text));
      setNote('');
    } catch (e) {
      setNote((e as Error).message);
    }
  };

  return (
    <div className="ld-save">
      <h3 className="ld-setup-h">Move your progress</h3>
      <p className="ld-muted">Take your goals, chapters and current run to another device. Nothing is sent anywhere: you carry the code yourself.</p>
      <div className="ld-row">
        <button type="button" className="ld-btn ld-small" onClick={copy}>
          Copy save code
        </button>
        <button type="button" className="ld-btn ld-small" onClick={download}>
          Save as a file
        </button>
      </div>
      <label className="ld-save-in">
        <b>Have a code?</b>
        <textarea ref={box} rows={2} value={code} placeholder="Paste a save code" spellCheck={false} autoComplete="off" onChange={(e) => (setCode(e.target.value), setFound(null), setNote(''))} />
      </label>
      <div className="ld-row">
        <button type="button" className="ld-btn ld-small" disabled={!code.trim()} onClick={() => read(code)}>
          Load code
        </button>
        <button type="button" className="ld-btn ld-small" onClick={() => file.current?.click()}>
          Open a file
        </button>
        <input
          ref={file}
          type="file"
          accept=".txt,text/plain"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) read(f.size > 1_000_000 ? '' : await f.text());
          }}
        />
      </div>
      {note && (
        <p className="ld-note" role="status">
          {note}
        </p>
      )}
      {found && (
        <div className="ld-save-found" role="alert">
          <p>
            <b>Replace what is on this device?</b> The save has {found.stats.runs} {found.stats.runs === 1 ? 'run' : 'runs'}, {goalsDone(found.stats).size} goals done
            {found.run ? ` and a run on floor ${floorOf(found.run) || 1}` : ' and no run in progress'}. What is here now will be gone.
          </p>
          <div className="ld-row">
            <button type="button" className="ld-btn ld-small ld-danger" onClick={() => onLoad(found)}>
              Replace
            </button>
            <button type="button" className="ld-btn ld-small" onClick={() => setFound(null)}>
              Keep mine
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
