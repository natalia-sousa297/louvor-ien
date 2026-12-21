import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Bold, Eye, Heading, PencilLine, Save, Underline } from 'lucide-react';
import { useApp } from '../lib/ctx.js';
import { run, supabase } from '../lib/supabase.js';
import { Back, Empty, Field, PageHead, toast } from '../components/ui.jsx';
import Chart from '../components/Chart.jsx';
import { COLORS, KEYS } from '../lib/music.js';
import { useUnsaved } from '../lib/hooks.js';

const BLANK = {
  title: '', artist: '', composer: '', album: '', version: '', bpm: '', time_signature: '', category: '', tags: '',
  youtube_url: '', spotify_url: '', original_key: 'C', current_key: '', capo: 0, content: '', notes: '',
};
const ALL_KEYS = [...KEYS, ...KEYS.map((k) => `${k}m`)];
const SAMPLE = '[Intro]\nG  D  Em  C\n\n[Verso]\nG              D\nEscreva a letra aqui\nEm             C\nAqui continua a letra';

export default function SongForm() {
  const { id } = useParams();
  const { songs, reload } = useApp();
  const song = songs.find((s) => s.id === id);
  const nav = useNavigate();
  const [f, setF] = useState(() =>
    song ? Object.fromEntries(Object.keys(BLANK).map((k) => [k, k === 'tags' ? song.tags.join(', ') : song[k] ?? ''])) : BLANK,
  );
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const area = useRef(null);
  useUnsaved(dirty);
  if (id && !song) return <Empty title="Música não encontrada" />;

  const set = (k, v) => { setF((x) => ({ ...x, [k]: v })); setDirty(true); };
  const bind = (k) => ({ value: f[k], onChange: (e) => set(k, e.target.value) });
  const text = (k, label, props) => <Field label={label}><input placeholder={label} {...bind(k)} {...props} /></Field>;

  function replace(from, to, str) {
    const el = area.current;
    el.focus();
    el.setSelectionRange(from, to);
    // execCommand mantém o "desfazer" (Ctrl+Z) funcionando
    if (!document.execCommand('insertText', false, str)) set('content', f.content.slice(0, from) + str + f.content.slice(to));
  }
  function wrap(open, close) {
    const { selectionStart: a, selectionEnd: b, value } = area.current;
    if (a === b) return toast('Selecione primeiro o trecho que quer formatar.');
    // cada linha recebe a própria marcação
    replace(a, b, value.slice(a, b).split('\n').map((l) => (l.trim() ? l.replace(/^(\s*)(.*?)(\s*)$/, `$1${open}$2${close}$3`) : l)).join('\n'));
  }
  function heading() {
    const { selectionStart: a, value } = area.current;
    const from = value.lastIndexOf('\n', a - 1) + 1;
    const end = value.indexOf('\n', a);
    const to = end < 0 ? value.length : end;
    const line = value.slice(from, to).trim();
    replace(from, to, /^\[.*\]/.test(line) ? line.replace(/^\[(.*?)\]/, '$1') : `[${line || 'Refrão'}]`);
  }

  async function save(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const row = {
      ...f, title: f.title.trim(), artist: f.artist.trim(), bpm: f.bpm ? +f.bpm : null, capo: +f.capo,
      current_key: f.current_key || null, youtube_url: f.youtube_url.trim(), spotify_url: f.spotify_url.trim(),
      tags: f.tags.split(',').map((t) => t.trim()).filter(Boolean),
    };
    try {
      const saved = await run(
        song ? supabase.from('songs').update(row).eq('id', id).select('id').single() : supabase.from('songs').insert(row).select('id').single(),
      );
      setDirty(false);
      await reload();
      toast('Música salva!');
      nav(`/musica/${saved.id}`, { replace: true });
    } catch (err) {
      console.error(err);
      toast('Não foi possível salvar. Verifique sua internet e tente de novo.', true);
      setBusy(false);
    }
  }

  const url = { type: 'url', pattern: 'https?://.+', title: 'Cole o link completo, começando com https://' };
  return (
    <form className="form" onSubmit={save}>
      <Back to={song ? `/musica/${id}` : '/biblioteca'}>Voltar</Back>
      <PageHead title={song ? 'Editar música' : 'Nova música'} sub="Cadastre a cifra uma vez para toda a equipe." />
      <div className="card pad">
        <h2>Informações da música</h2>
        <div className="fields">
          {text('title', 'Título da música', { required: true })}
          {text('artist', 'Artista / Banda')}
          {text('composer', 'Autor / Compositor')}
          {text('album', 'Álbum')}
          {text('version', 'Versão')}
          {text('bpm', 'BPM', { type: 'number', min: 1, max: 400, inputMode: 'numeric' })}
          {text('time_signature', 'Compasso')}
          {text('category', 'Categoria')}
          {text('tags', 'Tags (separadas por vírgula)')}
          {text('youtube_url', 'Link do YouTube', url)}
          {text('spotify_url', 'Link do Spotify', url)}
          <Field label="Tom original"><select {...bind('original_key')}>{ALL_KEYS.map((k) => <option key={k}>{k}</option>)}</select></Field>
          <Field label="Tom atual (da cifra)">
            <select {...bind('current_key')}><option value="">Mesmo do original</option>{ALL_KEYS.map((k) => <option key={k}>{k}</option>)}</select>
          </Field>
          <Field label="Capotraste">
            <select {...bind('capo')}><option value="0">Sem capotraste</option>{KEYS.slice(1).map((_, i) => <option key={i} value={i + 1}>{i + 1}ª casa</option>)}</select>
          </Field>
        </div>
      </div>
      <div className="card pad">
        <h2>Letra e cifra</h2>
        <p className="muted">Use [Intro], [Verso] ou [Refrão] para marcar seções — personalize o nome como quiser. Para instruções da banda, escreva após o colchete: [Refrão] entra bateria, tribal. Coloque acordes em linhas separadas da letra, mantendo os espaços para o alinhamento. A barra acima do campo aplica negrito, sublinhado e cores ao trecho selecionado. Escreva os acordes no tom real, sem descontar o capotraste.</p>
        <div className="tools">
          {!preview && (
            <>
              <button type="button" title="Negrito" aria-label="Negrito" onClick={() => wrap('*', '*')}><Bold size={16} /></button>
              <button type="button" title="Sublinhado" aria-label="Sublinhado" onClick={() => wrap('{u:', '}')}><Underline size={16} /></button>
              <button type="button" title="Transformar a linha em seção" aria-label="Transformar a linha em seção" onClick={heading}><Heading size={16} /></button>
              <i />
              {Object.entries(COLORS).map(([n, c]) => (
                <button key={n} type="button" title={`Cor: ${n}`} aria-label={`Cor: ${n}`} onClick={() => wrap(`{${n}:`, '}')}><span className="dot" style={{ background: c }} /></button>
              ))}
              <i />
            </>
          )}
          <button type="button" className="wide" onClick={() => setPreview(!preview)}>{preview ? <><PencilLine size={16} /> Editar</> : <><Eye size={16} /> Ver como fica</>}</button>
        </div>
        {preview
          ? <div className="preview"><Chart content={f.content} semitones={0} size={16} /></div>
          : <textarea ref={area} className="mono" rows={22} wrap="off" spellCheck={false} placeholder={SAMPLE} aria-label="Letra e cifra" {...bind('content')} />}
      </div>
      <div className="card pad">
        <Field label="Observações"><textarea rows={4} placeholder="Orientações para a equipe..." {...bind('notes')} /></Field>
      </div>
      <button className="btn primary" disabled={busy}><Save size={17} /> {busy ? 'Salvando…' : 'Salvar música'}</button>
    </form>
  );
}
