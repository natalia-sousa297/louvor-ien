import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, CopyPlus, Download, ExternalLink, FileDown, FileText, Guitar, Heart, Maximize2, Minus, Pencil, Plus, Share2, Sparkles, Trash2 } from 'lucide-react';
import { useApp } from '../lib/ctx.js';
import { appLink, run, supabase } from '../lib/supabase.js';
import { Back, Empty, share, toast } from '../components/ui.jsx';
import Chart from '../components/Chart.jsx';
import Stage from '../components/Stage.jsx';
import { useFontSize } from '../lib/hooks.js';
import { interval, parseSong, setlistItems, setlistSongUrl, songKey, suggestCapo, transposeContent, transposeKey, versionTitle } from '../lib/music.js';
import { fileName, songPdf } from '../lib/pdf.js';

export default function Song() {
  const { id } = useParams();
  const { songs, setlists } = useApp();
  const [params] = useSearchParams();
  const song = songs.find((s) => s.id === id);
  if (!song) return <><Back to="/biblioteca">Biblioteca</Back><Empty title="Música não encontrada">Ela pode ter sido apagada.</Empty></>;
  // Aberta a partir de um setlist: dá para ir à música anterior e à próxima.
  const setlist = setlists.find((s) => s.id === params.get('setlist'));
  const items = setlist ? setlistItems(setlist, songs) : [];
  const n = +params.get('n');
  const set = items[n]?.song_id === id ? { setlist, items, n } : null;
  return <View key={`${id}${params}`} song={song} set={set} />;
}

function View({ song, set }) {
  const { songs, admin, favorites, toggleFavorite, reload, setData } = useApp();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const base = songKey(song);
  const [semis, setSemis] = useState(params.get('tom') ? interval(base, params.get('tom')) : 0);
  const [capo, setCapo] = useState(song.capo);
  const [size, setSize] = useFontSize();
  const [stage, setStage] = useState(false);
  const [saving, setSaving] = useState(false);
  const key = transposeKey(base, semis);
  const tip = suggestCapo(key);
  const fav = favorites.has(song.id);

  useEffect(() => {
    const h = setTimeout(() => {
      supabase.rpc('count_view', { song: song.id }).then(({ error }) => {
        if (!error) setData((d) => ({ ...d, songs: d.songs.map((s) => (s.id === song.id ? { ...s, views: s.views + 1 } : s)) }));
      });
    }, 3000);
    return () => clearTimeout(h);
  }, [song.id]);

  const pdf = (lyrics) => songPdf(song, key, capo, lyrics).then(() =>
    toast(lyrics ? 'PDF só com a letra baixado. Para baixar com os acordes, use o botão ao lado.' : 'PDF da cifra baixado! Procure em Downloads.')).catch((e) => { console.error(e); toast('Não foi possível gerar o PDF.', true); });
  function txt() {
    const body = parseSong(song.content, semis - capo)
      .map((s) => [s.title && `[${s.title}] ${s.note}`.trim(), ...s.lines.map((l) => l.text)].filter((x) => x !== '').join('\n')).join('\n\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([`${song.title}\n${song.artist}\nTom: ${key}${capo ? ` (capo ${capo})` : ''}\n\n${body}\n`], { type: 'text/plain;charset=utf-8' }));
    a.download = `${fileName(song.title)}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  async function saveVersion() {
    const title = versionTitle(song.title, key);
    const same = songs.find((s) => s.artist === song.artist && songKey(s) === key && versionTitle(s.title, key) === title);
    if (same) {
      toast(`Já existe uma versão em ${key}. Abrindo…`);
      nav(`/musica/${same.id}`);
      return;
    }
    if (!confirm(`Salvar "${title}" na biblioteca da equipe? A versão em ${base} continua como está.`)) return;
    setSaving(true);
    const { id, views, created_at, updated_at, created_by, ...rest } = song;
    try {
      const saved = await run(supabase.from('songs').insert({
        ...rest, title, capo, current_key: key === song.original_key ? null : key, content: transposeContent(song.content, semis),
      }).select('id').single());
      await reload();
      toast(`Versão em ${key} salva!`);
      nav(`/musica/${saved.id}`);
    } catch (e) {
      console.error(e);
      toast('Não foi possível salvar. Verifique sua internet e tente de novo.', true);
      setSaving(false);
    }
  }
  async function remove() {
    if (!confirm(`Apagar "${song.title}" para toda a equipe? Ela também sai dos setlists. Não dá para desfazer.`)) return;
    try {
      await run(supabase.from('songs').delete().eq('id', song.id));
      nav('/biblioteca', { replace: true });
      await reload();
      toast('Música apagada.');
    } catch { toast('Não foi possível apagar.', true); }
  }
  const info = [
    ['Compositor', song.composer], ['Álbum', song.album], ['Versão', song.version], ['BPM', song.bpm],
    ['Compasso', song.time_signature], ['Categoria', song.category],
  ].filter(([, v]) => v);
  const Act = ({ label, icon: Icon, ...p }) => <button className="act" title={label} aria-label={label} {...p}><Icon size={18} {...(p.fill ? { fill: p.fill } : {})} /></button>;

  return (
    <>
      <Back to={set ? `/setlists/${set.setlist.id}` : '/biblioteca'}>{set ? set.setlist.name : 'Biblioteca'}</Back>
      <div className="song-head">
        <div>
          <p className="kicker green">Cifra da equipe</p>
          <h1>{song.title}</h1>
          <p className="artist">{song.artist}</p>
        </div>
        <div className="acts">
          <Act label="Tela cheia" icon={Maximize2} onClick={() => setStage(true)} />
          <Act label="Compartilhar" icon={Share2} onClick={() => share(song.title, `${song.title}${song.artist ? ` — ${song.artist}` : ''} (tom ${key})`, appLink(`/musica/${song.id}${semis ? `?tom=${encodeURIComponent(key)}` : ''}`))} />
          <button className={`act ${fav ? 'faved' : ''}`} title="Favoritar" aria-label="Favoritar" aria-pressed={fav} onClick={() => toggleFavorite(song.id)}>
            <Heart size={18} fill={fav ? 'currentColor' : 'none'} />
          </button>
          <Act label="Baixar em texto (TXT)" icon={Download} onClick={txt} />
          <Act label="PDF só com a letra" icon={FileText} onClick={() => pdf(true)} />
          <Act label="PDF da cifra" icon={FileDown} onClick={() => pdf(false)} />
          {admin && <Link className="act dark" title="Editar" aria-label="Editar" to={`/musica/${song.id}/editar`}><Pencil size={18} /></Link>}
          {admin && <button className="act red" title="Apagar" aria-label="Apagar" onClick={remove}><Trash2 size={18} /></button>}
        </div>
      </div>
      <div className="card bar">
        <div><span className="lbl">Tom original</span><b className="big">{song.original_key}</b></div>
        <div className="row">
          <button className="sq" onClick={() => setSemis(semis - 1)} aria-label="Baixar meio tom"><Minus size={18} /></button>
          <button className="now" onClick={() => setSemis(0)} title="Voltar ao tom da cifra"><span className="lbl">Tom atual</span><b className="big green">{key}</b></button>
          <button className="sq" onClick={() => setSemis(semis + 1)} aria-label="Subir meio tom"><Plus size={18} /></button>
          <button className="sq" onClick={() => setSize(size - 1)} aria-label="Diminuir letra">A-</button>
          <button className="sq" onClick={() => setSize(size + 1)} aria-label="Aumentar letra">A+</button>
        </div>
        {admin && key !== base && (
          <button className="btn primary small save-version" disabled={saving} onClick={saveVersion}>
            <CopyPlus size={15} /> {saving ? 'Salvando…' : `Salvar nova versão em ${key}`}
          </button>
        )}
      </div>
      <div className="card bar">
        <div className="row">
          <Guitar size={18} className="green" />
          <div><span className="lbl">Capotraste</span><b className="green">{capo ? `${capo}ª casa · formas de ${transposeKey(key, -capo)}` : 'Sem capotraste'}</b></div>
          <button className="sq sm" disabled={!capo} onClick={() => setCapo(capo - 1)} aria-label="Capotraste uma casa abaixo"><Minus size={15} /></button>
          <button className="sq sm" disabled={capo >= 11} onClick={() => setCapo(capo + 1)} aria-label="Capotraste uma casa acima"><Plus size={15} /></button>
        </div>
        <button className="btn small tip-btn" onClick={() => setCapo(tip.capo)}><Sparkles size={15} /> Sugerir: {tip.capo ? `capo ${tip.capo}` : 'sem capo'} · {tip.shape}</button>
      </div>
      <div className="song-cols">
        <article className="card chart-card"><Chart content={song.content} semitones={semis - capo} size={size} /></article>
        <aside className="card about">
          <h2>Sobre a música</h2>
          {info.length > 0 && <dl>{info.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
          {song.tags.length > 0 && <p className="tags">{song.tags.map((t) => <span key={t}>{t}</span>)}</p>}
          {song.notes && <><h3>Observações</h3><p className="pre">{song.notes}</p></>}
          {[['YouTube', song.youtube_url], ['Spotify', song.spotify_url]].filter(([, u]) => /^https?:\/\//i.test(u)).map(([l, u]) => (
            <a key={l} className="btn small" href={u} target="_blank" rel="noreferrer"><ExternalLink size={14} /> {l}</a>
          ))}
          {!info.length && !song.tags.length && !song.notes && !song.youtube_url && !song.spotify_url && <p className="muted">Sem informações adicionais.</p>}
        </aside>
      </div>
      {set && <SetNav {...set} />}
      {stage && (
        <Stage
          items={set ? set.items.map((x, i) => (i === set.n ? { song, key, capo } : x)) : [{ song, key, capo }]}
          start={set?.n || 0}
          onClose={(i) => {
            setStage(false);
            if (set && i !== set.n) nav(setlistSongUrl(set.setlist.id, set.items[i], i), { replace: true });
          }}
        />
      )}
    </>
  );
}

function SetNav({ setlist, items, n }) {
  const Go = ({ to, label, next }) => {
    const item = items[to];
    if (!item) return <span className="go-song off">{next ? 'Última música' : 'Primeira música'}</span>;
    return (
      <Link className={`go-song ${next ? 'next' : ''}`} replace to={setlistSongUrl(setlist.id, item, to)}>
        {!next && <ChevronLeft size={20} />}
        <span><small>{label}</small><strong>{item.song.title}</strong></span>
        {next && <ChevronRight size={20} />}
      </Link>
    );
  };
  return (
    <nav className="set-nav" aria-label="Músicas do setlist">
      <Go to={n - 1} label="Anterior" />
      <b>{n + 1}/{items.length}</b>
      <Go to={n + 1} label="Próxima" next />
    </nav>
  );
}
