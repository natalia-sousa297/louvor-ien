import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Music2, ListMusic } from 'lucide-react';
import { fmtDate, plural, songKey } from '../lib/music.js';

let push = () => {};
export const toast = (text, bad = false) => push({ text, bad, id: Math.random() });

export function Toasts() {
  const [t, setT] = useState(null);
  push = setT;
  useEffect(() => {
    if (!t) return;
    const h = setTimeout(() => setT(null), 4500);
    return () => clearTimeout(h);
  }, [t]);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {t && <div className={`toast ${t.bad ? 'bad' : ''}`}>{t.text}</div>}
    </div>
  );
}

export const Loading = ({ full }) => (
  <div className={full ? 'center-page' : 'loading'} role="status">
    <div className="spinner" />
    <span className="sr">Carregando</span>
  </div>
);

export const Back = ({ to, children }) => (
  <Link className="back" to={to}>
    <ArrowLeft size={16} /> {children}
  </Link>
);

export const PageHead = ({ title, sub, children }) => (
  <div className="page-head">
    <div>
      <h1>{title}</h1>
      {sub && <p className="muted">{sub}</p>}
    </div>
    {children && <div className="row">{children}</div>}
  </div>
);

export const SongCard = ({ song, extra }) => (
  <Link className="item" to={`/musica/${song.id}`}>
    <span className="item-icon"><Music2 size={20} /></span>
    <span className="item-text">
      <strong>{song.title}</strong>
      <small>{[song.artist, `Tom ${songKey(song)}`].filter(Boolean).join(' · ')}</small>
    </span>
    {extra && <small className="item-extra">{extra}</small>}
    <ArrowUpRight size={18} className="go" />
  </Link>
);

export const SetlistCard = ({ setlist }) => (
  <Link className="item" to={`/setlists/${setlist.id}`}>
    <span className="item-icon sand"><ListMusic size={20} /></span>
    <span className="item-text">
      <strong>{setlist.name}</strong>
      <small>{fmtDate(setlist.date)} · {plural(setlist.items.length, 'música', 'músicas')}</small>
    </span>
    <ArrowUpRight size={18} className="go" />
  </Link>
);

export const Empty = ({ icon: Icon, title, children }) => (
  <div className="empty">
    {Icon && <Icon size={28} />}
    <strong>{title}</strong>
    {children && <p>{children}</p>}
  </div>
);

export const Field = ({ label, children, wide, hint }) => (
  <label className={`field ${wide ? 'wide' : ''}`}>
    <span>{label}</span>
    {children}
    {hint && <small className="muted">{hint}</small>}
  </label>
);

/** Compartilha pelo menu do celular; no computador, copia. */
export async function share(title, text, url) {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ title, text, url });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  await copy(url ? `${text}\n${url}` : text);
}
export async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast('Copiado! Agora é só colar.');
  } catch {
    window.prompt('Copie o texto abaixo:', text);
  }
}
