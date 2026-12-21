import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Download, ExternalLink, FileDown, FileText, Guitar, Heart, Maximize2, Minus, Pencil, Plus, Share2, Sparkles, Trash2 } from 'lucide-react';
import { useApp } from '../lib/ctx.js';
import { appLink, run, supabase } from '../lib/supabase.js';
import { Back, Empty, share, toast } from '../components/ui.jsx';
import Chart from '../components/Chart.jsx';
import Stage from '../components/Stage.jsx';
import { useFontSize } from '../lib/hooks.js';
import { interval, parseSong, songKey, suggestCapo, transposeKey } from '../lib/music.js';
import { fileName, songPdf } from '../lib/pdf.js';

export default function Song() {
  const { id } = useParams();
  const { songs } = useApp();
  const song = songs.find((s) => s.id === id);
  if (!song) return <><Back to="/biblioteca">Biblioteca</Back><Empty title="Música não encontrada">Ela pode ter sido apagada.</Empty></>;
  return <View key={id} song={song} />;
}

function View({ song }) {
  const { admin, favorites, toggleFavorite, reload, setData } = useApp();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const base = songKey(song);
  const [semis, setSemis] = useState(params.get('tom') ? interval(base, params.get('tom')) : 0);
  const [capo, setCapo] = useState(song.capo);
  const [size, setSize] = useFontSize();
  const [stage, setStage] = useState(false);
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

  const pdf = (lyrics) => songPdf(song, key, capo, lyrics).catch((e) => { console.error(e); toast('Não foi possível gerar o PDF.', true); });
  function txt() {
    const body = parseSong(song.content, semis - capo)
      .map((s) => [s.title && `[${s.title}] ${s.note}`.trim(), ...s.lines.map((l) => l.text)].filter((x) => x !== '').join('\n')).join('\n\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([`${song.title}\n${song.artist}\nTom: ${key}${capo ? ` (capo ${capo})` : ''}\n\n${body}\n`], { type: 'text/plain;charset=utf-8' }));
    a.download = `${fileName(song.title)}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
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
      <Back to="/biblioteca">Biblioteca</Back>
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
      {stage && <Stage items={[{ song, key, capo }]} onClose={() => setStage(false)} />}
    </>
  );
}
