import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Heart, LibraryBig, ListMusic, Plus, Search, Settings } from 'lucide-react';
import { useApp } from '../lib/ctx.js';
import { Empty, SetlistCard, SongCard } from '../components/ui.jsx';
import { plural } from '../lib/music.js';

const Head = ({ title, to }) => (
  <div className="sec-head">
    <h2>{title}</h2>
    <Link to={to}>Ver todos <ArrowRight size={15} /></Link>
  </div>
);

export default function Home() {
  const { songs, setlists, admin, profile, ministry } = useApp();
  const [q, setQ] = useState('');
  const nav = useNavigate();
  const top = songs.filter((s) => s.views > 0).sort((a, b) => b.views - a.views).slice(0, 4);
  return (
    <>
      <section className="hero">
        <p className="kicker">{ministry}</p>
        <h1>Olá, {profile.name}.</h1>
        <p>Suas cifras e repertórios, sempre à mão para o próximo ensaio ou culto.</p>
        <form className="search" onSubmit={(e) => { e.preventDefault(); nav(`/biblioteca?q=${encodeURIComponent(q)}`); }}>
          <Search size={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar música ou artista..." aria-label="Buscar música ou artista" type="search" />
        </form>
      </section>
      {admin && (
        <div className="row actions">
          <Link className="btn primary" to="/musica/nova"><Plus size={17} /> Nova música</Link>
          <Link className="btn" to="/setlists/novo"><Plus size={17} /> Novo setlist</Link>
        </div>
      )}
      <div className="tiles">
        {[['/biblioteca', 'Biblioteca', LibraryBig], ['/setlists', 'Setlists', ListMusic], ['/favoritos', 'Favoritos', Heart], ['/ajustes', 'Configurações', Settings]].map(([to, l, I]) => (
          <Link key={to} to={to} className="tile"><span className="item-icon"><I size={19} /></span> <strong>{l}</strong></Link>
        ))}
      </div>
      <div className="cols">
        <div>
          <Head title="Adicionadas recentemente" to="/biblioteca" />
          <div className="stack">{songs.slice(0, 4).map((s) => <SongCard key={s.id} song={s} />)}</div>
          {!songs.length && <Empty title="Nenhuma música ainda" />}
          {top.length > 0 && (
            <>
              <Head title="Mais acessadas" to="/biblioteca?ordem=acessos" />
              <div className="stack">{top.map((s) => <SongCard key={s.id} song={s} extra={plural(s.views, 'visualização', 'visualizações')} />)}</div>
            </>
          )}
        </div>
        <div>
          <Head title="Setlists recentes" to="/setlists" />
          <div className="stack">{setlists.slice(0, 4).map((s) => <SetlistCard key={s.id} setlist={s} />)}</div>
          {!setlists.length && <Empty title="Nenhum setlist ainda">{admin ? 'Crie o repertório do próximo culto.' : 'Quando a equipe montar um repertório, ele aparece aqui.'}</Empty>}
        </div>
      </div>
    </>
  );
}
