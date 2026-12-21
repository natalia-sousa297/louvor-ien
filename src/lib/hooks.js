import { useEffect, useState } from 'react';

const initial = () => {
  try {
    const n = +localStorage.getItem('fonte');
    if (n >= 10 && n <= 36) return n;
  } catch { /* sem armazenamento */ }
  return innerWidth < 640 ? 13 : 20;
};
/** Tamanho da letra da cifra, lembrado neste aparelho. */
export function useFontSize() {
  const [size, set] = useState(initial);
  const setSize = (n) => {
    const v = Math.min(36, Math.max(10, n));
    set(v);
    try { localStorage.setItem('fonte', v); } catch { /* ignora */ }
  };
  return [size, setSize];
}

/** Avisa antes de fechar a página com alterações não salvas. */
export function useUnsaved(dirty) {
  useEffect(() => {
    if (!dirty) return;
    const h = (e) => e.preventDefault();
    addEventListener('beforeunload', h);
    return () => removeEventListener('beforeunload', h);
  }, [dirty]);
}
