import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, FileDown, ListMusic, Pencil, Play, Plus, Save, Search, Share2, Trash2, X } from 'lucide-react';
import { useApp } from '../lib/ctx.js';
import { appLink, run, supabase } from '../lib/supabase.js';
import { Back, Empty, Field, PageHead, SetlistCard, share, toast } from '../components/ui.jsx';
import Stage from '../components/Stage.jsx';
import { KEYS, fmtDate, norm, plural, songKey } from '../lib/music.js';
import { setlistPdf } from '../lib/pdf.js';
import { useUnsaved } from '../lib/hooks.js';

export function Setlists() {
  const { setlists, admin } = useApp();
  const list = [...setlists].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  return (
    <>
      <PageHead title="Setlists" sub="Os repertórios dos ensaios, cultos e eventos.">
        {admin && <Link className="btn primary" to="/setlists/novo"><Plus size={17} /> Novo setlist</Link>}
      </PageHead>
      <div className="grid2">{list.map((s) => <SetlistCard key={s.id} setlist={s} />)}</div>
      {!list.length && <Empty icon={ListMusic} title="Nenhum setlist ainda">{admin ? 'Toque em "Novo setlist" para montar o primeiro repertório.' : 'Quando a equipe montar um repertório, ele aparece aqui.'}</Empty>}
    </>
  );
}

export function SetlistView() {
  const { id } = useParams();
  const { setlists, songs, admin, reload } = useApp();
  const nav = useNavigate();
  const [stage, setStage] = useState(null);
  const s = setlists.find((x) => x.id === id);
  if (!s) return <><Back to="/setlists">Setlists</Back><Empty title="Setlist não encontrado" /></>;
  const items = s.items
    .map((i) => ({ ...i, song: songs.find((x) => x.id === i.song_id) }))
    .filter((i) => i.song)
    .map((i) => ({ ...i, key: i.key || songKey(i.song) }));
  async function remove() {
    if (!confirm(`Apagar o setlist "${s.name}"? As músicas continuam na biblioteca.`)) return;
    try {
      await run(supabase.from('setlists').delete().eq('id', id));
      nav('/setlists', { replace: true });
      await reload();
      toast('Setlist apagado.');
    } catch { toast('Não foi possível apagar.', true); }
  }
  const message = `*${s.name}* — ${fmtDate(s.date)}\n${items.map((i, n) => `${n + 1}. ${i.song.title} (${i.key})`).join('\n')}\n`;
  return (
    <>
      <Back to="/setlists">Setlists</Back>
      <div className="song-head">
        <div>
          <p className="kicker green">Setlist</p>
          <h1>{s.name}</h1>
          <p className="artist">{fmtDate(s.date)} · {plural(items.length, 'música', 'músicas')}</p>
        </div>
        <div className="acts">
          <button className="act" title="Compartilhar" aria-label="Compartilhar" onClick={() => share(s.name, message, appLink(`/setlists/${id}`))}><Share2 size={18} /></button>
          <button className="act" title="Baixar PDF" aria-label="Baixar PDF" disabled={!items.length} onClick={() => setlistPdf(s, items).catch(() => toast('Não foi possível gerar o PDF.', true))}><FileDown size={18} /></button>
          {admin && <Link className="act dark" title="Editar" aria-label="Editar" to={`/setlists/${id}/editar`}><Pencil size={18} /></Link>}
          {admin && <button className="act red" title="Apagar" aria-label="Apagar" onClick={remove}><Trash2 size={18} /></button>}
        </div>
      </div>
      {items.length > 0 && <button className="btn primary actions" onClick={() => setStage(0)}><Play size={17} /> Tocar o setlist</button>}
      {s.notes && <div className="card pad pre">{s.notes}</div>}
      <ol className="set">
        {items.map((i, n) => (
          <li key={i.id}>
            <Link className="item" to={`/musica/${i.song_id}?tom=${encodeURIComponent(i.key)}`}>
              <span className="item-icon num">{n + 1}</span>
              <span className="item-text"><strong>{i.song.title}</strong><small>{[i.song.artist, i.notes].filter(Boolean).join(' · ')}</small></span>
              <span className="key">{i.key}</span>
            </Link>
          </li>
        ))}
      </ol>
      {stage !== null && <Stage items={items.map((i) => ({ song: i.song, key: i.key, capo: i.song.capo }))} start={stage} onClose={() => setStage(null)} />}
    </>
  );
}

export function SetlistForm() {
  const { id } = useParams();
  const { setlists, songs, reload } = useApp();
  const nav = useNavigate();
  const old = setlists.find((s) => s.id === id);
  const [name, setName] = useState(old?.name || '');
  const [date, setDate] = useState(old?.date || '');
  const [notes, setNotes] = useState(old?.notes || '');
  const [items, setItems] = useState(() => (old?.items || []).map((i) => ({ uid: i.id, song_id: i.song_id, key: i.key, notes: i.notes })));
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  useUnsaved(dirty);
  if (id && !old) return <Empty title="Setlist não encontrado" />;
  const change = (fn) => (v) => { setDirty(true); fn(v); };
  const update = change(setItems);
  const patch = (n, p) => update(items.map((x, k) => (k === n ? { ...x, ...p } : x)));
  const move = (n, d) => { const l = [...items]; [l[n], l[n + d]] = [l[n + d], l[n]]; update(l); };
  const words = norm(q).split(/\s+/).filter(Boolean);
  const found = songs
    .filter((s) => words.every((w) => norm(`${s.title} ${s.artist}`).includes(w)))
    .sort((a, b) => a.title.localeCompare(b.title, 'pt', { sensitivity: 'base' }));

  async function save(e) {
    e.preventDefault();
    if (busy) return;
    if (!items.length && !confirm('O setlist está sem músicas. Salvar assim mesmo?')) return;
    setBusy(true);
    try {
      const sid = await run(supabase.rpc('save_setlist', {
        sid: id || null, s_name: name.trim(), s_date: date || null, s_notes: notes,
        items: items.map(({ song_id, key, notes: n }) => ({ song_id, key, notes: n })),
      }));
      setDirty(false);
      await reload();
      toast('Setlist salvo!');
      nav(`/setlists/${sid}`, { replace: true });
    } catch (err) {
      console.error(err);
      toast('Não foi possível salvar. Verifique sua internet e tente de novo.', true);
      setBusy(false);
    }
  }
  return (
    <form className="form" onSubmit={save}>
      <Back to={id ? `/setlists/${id}` : '/setlists'}>Voltar</Back>
      <PageHead title={id ? 'Editar setlist' : 'Novo setlist'} sub="Monte o repertório, na ordem e no tom em que a equipe vai tocar." />
      <div className="card pad">
        <div className="fields">
          <Field label="Nome"><input required value={name} onChange={(e) => change(setName)(e.target.value)} placeholder="Ex.: Culto dominical" /></Field>
          <Field label="Data"><input type="date" value={date} onChange={(e) => change(setDate)(e.target.value)} /></Field>
          <Field label="Observações" wide><textarea rows={2} value={notes} onChange={(e) => change(setNotes)(e.target.value)} placeholder="Horário, roupa, avisos..." /></Field>
        </div>
      </div>
      <div className="card pad">
        <h2>Músicas do setlist ({items.length})</h2>
        {!items.length && <p className="muted">Escolha as músicas na lista abaixo.</p>}
        <ol className="edit-list">
          {items.map((i, n) => {
            const s = songs.find((x) => x.id === i.song_id);
            if (!s) return null;
            return (
              <li key={i.uid}>
                <span className="num">{n + 1}</span>
                <span className="item-text"><strong>{s.title}</strong><small>{s.artist}</small></span>
                <select aria-label={`Tom de ${s.title}`} value={i.key || songKey(s)} onChange={(e) => patch(n, { key: e.target.value })}>
                  {KEYS.map((k) => (/m$/.test(songKey(s)) ? `${k}m` : k)).map((k) => <option key={k}>{k}</option>)}
                </select>
                <input className="obs" aria-label={`Observação de ${s.title}`} placeholder="Observação" value={i.notes} onChange={(e) => patch(n, { notes: e.target.value })} />
                <span className="row tight">
                  <button type="button" className="sq sm" disabled={!n} onClick={() => move(n, -1)} aria-label="Subir"><ArrowUp size={15} /></button>
                  <button type="button" className="sq sm" disabled={n === items.length - 1} onClick={() => move(n, 1)} aria-label="Descer"><ArrowDown size={15} /></button>
                  <button type="button" className="sq sm" onClick={() => update(items.filter((_, k) => k !== n))} aria-label="Tirar do setlist"><X size={15} /></button>
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      <div className="card pad">
        <h2>Adicionar músicas</h2>
        <div className="search"><Search size={18} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} placeholder="Buscar música ou artista..." aria-label="Buscar música" /></div>
        <div className="pick">
          {found.map((s) => (
            <button type="button" key={s.id} onClick={() => update([...items, { uid: Math.random(), song_id: s.id, key: songKey(s), notes: '' }])}>
              <span className="item-text"><strong>{s.title}</strong><small>{s.artist} · Tom {songKey(s)}</small></span>
              <Plus size={18} />
            </button>
          ))}
        </div>
      </div>
      <button className="btn primary" disabled={busy}><Save size={17} /> {busy ? 'Salvando…' : 'Salvar setlist'}</button>
    </form>
  );
}
