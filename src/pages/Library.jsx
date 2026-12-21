import { useSearchParams } from 'react-router-dom';
import { Heart, Search } from 'lucide-react';
import { useApp } from '../lib/ctx.js';
import { Empty, PageHead, SongCard } from '../components/ui.jsx';
import { keyIndex, norm, plural, songKey } from '../lib/music.js';

export default function Library({ favorites: onlyFavs }) {
  const { songs, favorites } = useApp();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const tone = params.get('tom') || '';
  const order = params.get('ordem') || 'tom';
  const set = (k, v) => setParams((p) => { v ? p.set(k, v) : p.delete(k); return p; }, { replace: true });

  const base = onlyFavs ? songs.filter((s) => favorites.has(s.id)) : songs;
  const sortKeys = (a, b) => keyIndex(a) - keyIndex(b) || a.length - b.length;
  const tones = [...new Set(base.map(songKey))].sort(sortKeys);
  const words = norm(q).split(/\s+/).filter(Boolean);
  const list = base.filter((s) => {
    if (tone && songKey(s) !== tone) return false;
    const hay = norm([s.title, s.artist, s.composer, s.album, s.category, ...s.tags, s.content].join(' '));
    return words.every((w) => hay.includes(w));
  });
  // título e artista primeiro; trecho da letra depois
  const inName = (s) => words.every((w) => norm(`${s.title} ${s.artist}`).includes(w));
  let groups;
  if (words.length) groups = [[null, [...list].sort((a, b) => inName(b) - inName(a))]];
  else if (order === 'az') groups = [[null, [...list].sort((a, b) => a.title.localeCompare(b.title, 'pt', { sensitivity: 'base' }))]];
  else if (order === 'acessos') groups = [[null, [...list].sort((a, b) => b.views - a.views)]];
  else if (order === 'recentes') groups = [[null, list]];
  else groups = [...new Set(list.map(songKey))].sort(sortKeys).map((k) => [k, list.filter((s) => songKey(s) === k)]);

  return (
    <>
      <PageHead title={onlyFavs ? 'Favoritos' : 'Biblioteca'} sub={onlyFavs ? 'As músicas que você marcou com o coração.' : 'Todas as cifras da equipe, organizadas por tom.'} />
      <div className="filters">
        <div className="search">
          <Search size={18} />
          <input type="search" value={q} onChange={(e) => set('q', e.target.value)} placeholder="Buscar por título, artista ou trecho da letra..." aria-label="Buscar" />
        </div>
        <select value={tone} onChange={(e) => set('tom', e.target.value)} aria-label="Filtrar por tom">
          <option value="">Todos os tons</option>
          {tones.map((t) => <option key={t}>{t}</option>)}
        </select>
        <select value={order} onChange={(e) => set('ordem', e.target.value)} aria-label="Ordenar">
          <option value="tom">Por tom</option>
          <option value="az">A a Z</option>
          <option value="recentes">Mais recentes</option>
          <option value="acessos">Mais acessadas</option>
        </select>
      </div>
      {list.length > 0 && <p className="count">{plural(list.length, 'música', 'músicas')} · {plural(new Set(list.map(songKey)).size, 'tom', 'tons')}</p>}
      {groups.map(([k, items]) => (
        <section key={k || 'todas'} className="tone-group">
          {k && <h2 className="tone"><span>{k}</span> {plural(items.length, 'música', 'músicas')}</h2>}
          <div className="grid2">
            {items.map((s) => <SongCard key={s.id} song={s} extra={order === 'acessos' && !words.length ? plural(s.views, 'visualização', 'visualizações') : null} />)}
          </div>
        </section>
      ))}
      {!list.length && (onlyFavs && !base.length
        ? <Empty icon={Heart} title="Nenhum favorito ainda">Abra uma música e toque no coração para guardá-la aqui.</Empty>
        : <Empty icon={Search} title="Nada encontrado">Tente outra palavra ou outro tom.</Empty>)}
    </>
  );
}
