import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Minus, Pause, Play, Plus, X } from 'lucide-react';
import Chart from './Chart.jsx';
import { interval, songKey, transposeKey } from '../lib/music.js';
import { useFontSize } from '../lib/hooks.js';

/** Tela cheia para tocar. items: [{ song, key, capo }] — key é o tom que soa. */
export default function Stage({ items, start = 0, onClose }) {
  const [i, setI] = useState(start);
  const [shift, setShift] = useState({});
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(3);
  const [size, setSize] = useFontSize();
  const box = useRef(null);
  const { song, key, capo = 0 } = items[i];
  const semis = interval(songKey(song), key) + (shift[i] || 0);
  const close = () => onClose(i);
  const go = (n) => {
    if (!items[n]) return;
    setI(n);
    setPlaying(false);
    box.current.scrollTop = 0;
  };

  useEffect(() => {
    const el = document.documentElement;
    let lock;
    el.requestFullscreen?.().catch(() => {});
    const wake = () => navigator.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {});
    const onShow = () => document.visibilityState === 'visible' && wake();
    wake();
    document.addEventListener('visibilitychange', onShow);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('visibilitychange', onShow);
      document.body.style.overflow = '';
      lock?.release().catch(() => {});
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight') go(i + 1);
      else if (e.key === 'ArrowLeft') go(i - 1);
      else if (e.key === ' ') { e.preventDefault(); setPlaying((p) => !p); }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    if (!playing) return;
    let raf, last;
    let pos = box.current.scrollTop;
    const step = (t) => {
      const el = box.current;
      if (last) {
        if (Math.abs(el.scrollTop - pos) > 3) pos = el.scrollTop; // a pessoa rolou com a mão
        pos += ((t - last) / 1000) * speed * 7;
        el.scrollTop = pos;
        if (el.scrollTop + el.clientHeight >= el.scrollHeight - 1) return setPlaying(false);
      }
      last = t;
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, i]);

  return createPortal(
    <div className="stage" role="dialog" aria-modal="true" aria-label={song.title}>
      <div className="stage-top">
        <div className="stage-title">
          <strong>{song.title}</strong>
          <small>
            Tom {transposeKey(songKey(song), semis)}
            {capo > 0 && ` · Capo ${capo}ª casa`}
            {items.length > 1 && ` · ${i + 1} de ${items.length}`}
          </small>
        </div>
        <button className="sq" onClick={close} aria-label="Fechar tela cheia"><X size={20} /></button>
      </div>
      <div className="stage-body" ref={box}>
        <Chart content={song.content} semitones={semis - capo} size={size} />
      </div>
      <div className="stage-bar">
        {items.length > 1 && <button className="sq" disabled={!i} onClick={() => go(i - 1)} aria-label="Música anterior"><ChevronLeft size={20} /></button>}
        <div className="group">
          <button className="sq" onClick={() => setShift({ ...shift, [i]: (shift[i] || 0) - 1 })} aria-label="Baixar meio tom"><Minus size={18} /></button>
          <b>{transposeKey(songKey(song), semis)}</b>
          <button className="sq" onClick={() => setShift({ ...shift, [i]: (shift[i] || 0) + 1 })} aria-label="Subir meio tom"><Plus size={18} /></button>
        </div>
        <div className="group">
          <button className="sq" onClick={() => setSize(size - 1)} aria-label="Diminuir letra">A-</button>
          <button className="sq" onClick={() => setSize(size + 1)} aria-label="Aumentar letra">A+</button>
        </div>
        <div className="group">
          <button className="sq on" onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pausar rolagem' : 'Rolagem automática'}>
            {playing ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <input type="range" min="1" max="10" value={speed} onChange={(e) => setSpeed(+e.target.value)} aria-label="Velocidade da rolagem" />
        </div>
        {items.length > 1 && <button className="sq" disabled={i === items.length - 1} onClick={() => go(i + 1)} aria-label="Próxima música"><ChevronRight size={20} /></button>}
      </div>
    </div>,
    document.body,
  );
}
