import { NavLink, Outlet, Link, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { Heart, House, LibraryBig, ListMusic, Music2, Plus, Settings, Users, WifiOff } from 'lucide-react';
import { useApp } from '../lib/ctx.js';

export default function Layout() {
  const { ministry, admin, profile, offline } = useApp();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  const nav = [
    ['/', 'Início', House],
    ['/biblioteca', 'Biblioteca', LibraryBig],
    ['/setlists', 'Setlists', ListMusic],
    ['/favoritos', 'Favoritos', Heart],
    admin && ['/equipe', 'Equipe', Users],
    ['/ajustes', 'Ajustes', Settings],
  ].filter(Boolean);
  return (
    <div className="shell">
      <aside className="side">
        <Link to="/" className="brand">
          <span className="logo"><Music2 size={24} /></span>
          <span>
            <strong title={ministry}>{ministry}</strong>
            <small>Biblioteca de cifras</small>
          </span>
        </Link>
        <nav aria-label="Principal">
          {nav.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end={to === '/'}>
              <Icon size={18} /> <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="tip">
          <strong>Sua música, em sintonia.</strong>
          <p>Tudo que a equipe precisa em um só lugar.</p>
        </div>
      </aside>
      <div className="main">
        <header className="top">
          <span className="top-title">Biblioteca da equipe</span>
          <Link to="/" className="top-brand">{ministry}</Link>
          <div className="row">
            {admin && (
              <Link className="btn primary small" to="/musica/nova"><Plus size={15} /> Nova música</Link>
            )}
            <Link className="avatar round" to="/ajustes" aria-label="Minha conta">{profile.name[0].toUpperCase()}</Link>
          </div>
        </header>
        {offline && <p className="offline" role="status"><WifiOff size={15} /> Sem internet: mostrando as cifras guardadas neste aparelho.</p>}
        <main><Outlet /></main>
      </div>
    </div>
  );
}
