import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { supabase, run } from './lib/supabase.js';
import { Ctx } from './lib/ctx.js';
import { clearCopy, readCopy, saveCopy } from './lib/offline.js';
import Layout from './components/Layout.jsx';
import { Loading, Toasts, toast } from './components/ui.jsx';
import { Convite, Entrar, Pendente, Redefinir } from './pages/Auth.jsx';
import Home from './pages/Home.jsx';
import Library from './pages/Library.jsx';
import Song from './pages/Song.jsx';
import SongForm from './pages/SongForm.jsx';
import { SetlistForm, SetlistView, Setlists } from './pages/Setlists.jsx';
import Team from './pages/Team.jsx';
import Settings from './pages/Settings.jsx';

const EMPTY = { songs: [], setlists: [], favorites: new Set(), ministry: 'Ministério de Louvor IEN' };

export default function App() {
  const [copy] = useState(readCopy); // o que ficou guardado da última vez
  const [userId, setUserId] = useState(copy?.profile.id); // undefined = carregando
  const [profile, setProfile] = useState(copy?.profile);
  const [data, setData] = useState(copy?.data ?? null);
  const [online, setOnline] = useState(navigator.onLine);
  const [stale, setStale] = useState(false); // mostrando a cópia porque a rede falhou
  const [error, setError] = useState('');

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (session) setUserId(session.user.id);
      else if (event === 'SIGNED_OUT' || !readCopy()) {
        clearCopy();
        setProfile(undefined);
        setData(null);
        setUserId(null);
      } // sem internet a sessão não renova, mas a pessoa continua na conta
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const load = useCallback(async () => {
    const [songs, setlists, favs, settings] = await Promise.all([
      run(supabase.from('songs').select('*').order('created_at', { ascending: false })),
      run(
        supabase
          .from('setlists')
          .select('*, items:setlist_items(id, song_id, position, key, notes)')
          .order('created_at', { ascending: false })
          .order('position', { referencedTable: 'setlist_items' }),
      ),
      run(supabase.from('favorites').select('song_id')),
      run(supabase.from('settings').select('ministry_name').single()),
    ]);
    setData({ songs, setlists, favorites: new Set(favs.map((f) => f.song_id)), ministry: settings.ministry_name });
  }, []);

  const start = useCallback(async () => {
    if (!userId) return;
    setError('');
    try {
      const p = await run(supabase.from('profiles').select('*').eq('id', userId).maybeSingle());
      if (p?.status === 'aprovado') await load();
      else {
        clearCopy();
        setData(null);
      }
      setProfile(p);
      setStale(false);
    } catch (e) {
      console.error(e);
      setStale(true);
      setError('Não foi possível carregar. Verifique sua internet.');
    }
  }, [userId, load]);

  useEffect(() => { start(); }, [start]);

  useEffect(() => {
    const change = () => {
      setOnline(navigator.onLine);
      if (navigator.onLine) start();
    };
    addEventListener('online', change);
    addEventListener('offline', change);
    return () => {
      removeEventListener('online', change);
      removeEventListener('offline', change);
    };
  }, [start]);

  useEffect(() => {
    if (data && profile?.status === 'aprovado') saveCopy(profile, data);
  }, [data, profile]);

  // Ao voltar para o app, busca o que a equipe mudou.
  useEffect(() => {
    if (!data) return;
    let last = Date.now();
    const onShow = () => {
      if (document.visibilityState === 'visible' && Date.now() - last > 60000) {
        last = Date.now();
        load().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', onShow);
    return () => document.removeEventListener('visibilitychange', onShow);
  }, [!data, load]);

  const ministry = data?.ministry ?? EMPTY.ministry;
  useEffect(() => {
    document.title = ministry;
  }, [ministry]);

  async function toggleFavorite(id) {
    const has = data.favorites.has(id);
    const apply = (on) =>
      setData((d) => {
        const favorites = new Set(d.favorites);
        on ? favorites.add(id) : favorites.delete(id);
        return { ...d, favorites };
      });
    apply(!has);
    try {
      await run(
        has
          ? supabase.from('favorites').delete().eq('song_id', id).eq('user_id', userId)
          : supabase.from('favorites').insert({ song_id: id }),
      );
    } catch {
      apply(has);
      toast('Não foi possível salvar o favorito.', true);
    }
  }

  let screen;
  if (userId === undefined) screen = <Loading full />;
  else if (userId === null) screen = <Entrar />;
  else if (error && !data)
    screen = (
      <div className="center-page">
        <p>{error}</p>
        <button className="btn primary" onClick={start}>Tentar novamente</button>
      </div>
    );
  else if (profile === undefined) screen = <Loading full />;
  else if (profile?.status !== 'aprovado') screen = <Pendente profile={profile} retry={start} />;
  else {
    const admin = profile.role === 'admin';
    const only = (el) => (admin ? el : <Navigate to="/" replace />);
    screen = (
      <Ctx.Provider value={{ ...data, profile, setProfile, admin, reload: load, setData, toggleFavorite, offline: !online || stale }}>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="biblioteca" element={<Library />} />
            <Route path="favoritos" element={<Library favorites key="fav" />} />
            <Route path="musica/nova" element={only(<SongForm key="nova" />)} />
            <Route path="musica/:id" element={<Song />} />
            <Route path="musica/:id/editar" element={only(<SongForm />)} />
            <Route path="setlists" element={<Setlists />} />
            <Route path="setlists/novo" element={only(<SetlistForm key="novo" />)} />
            <Route path="setlists/:id" element={<SetlistView />} />
            <Route path="setlists/:id/editar" element={only(<SetlistForm />)} />
            <Route path="equipe" element={only(<Team />)} />
            <Route path="ajustes" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Ctx.Provider>
    );
  }
  return (
    <>
      <Routes>
        <Route path="/convite/:token" element={<Convite />} />
        <Route path="/redefinir/:token" element={<Redefinir />} />
        <Route path="*" element={screen} />
      </Routes>
      <Toasts />
    </>
  );
}
