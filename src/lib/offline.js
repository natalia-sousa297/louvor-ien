// Cópia das cifras neste aparelho, para abrir o app sem internet.
// É apagada quando a pessoa sai da conta ou deixa de fazer parte da equipe.
const KEY = 'louvor-copia';
const TOKEN = /^sb-.*-auth-token$/;

export function readCopy() {
  try {
    if (!Object.keys(localStorage).some((k) => TOKEN.test(k))) return null; // saiu da conta
    const c = JSON.parse(localStorage.getItem(KEY));
    return c?.profile ? { ...c, data: { ...c.data, favorites: new Set(c.data.favorites) } } : null;
  } catch {
    return null;
  }
}
export function saveCopy(profile, data) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ profile, data: { ...data, favorites: [...data.favorites] } }));
  } catch { /* sem espaço: o app continua funcionando com internet */ }
}
export function clearCopy() {
  try { localStorage.removeItem(KEY); } catch { /* ignora */ }
}

export function registerApp() {
  // Página aberta de uma versão antiga pedindo um arquivo que já foi trocado: recarrega na nova.
  addEventListener('vite:preloadError', (e) => {
    if (!navigator.onLine) return;
    e.preventDefault();
    location.reload();
  });
  if (import.meta.env.PROD && 'serviceWorker' in navigator)
    addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch((e) => console.error(e)));
}

/** Sai da conta neste aparelho, mesmo sem internet. */
export async function leave(supabase) {
  location.hash = '#/';
  clearCopy();
  if (navigator.onLine) {
    const late = new Promise((ok) => setTimeout(() => ok({ error: 'lento' }), 4000));
    const { error } = await Promise.race([supabase.auth.signOut({ scope: 'local' }), late]);
    if (!error) return;
  }
  Object.keys(localStorage).filter((k) => TOKEN.test(k)).forEach((k) => localStorage.removeItem(k));
  location.reload();
}
