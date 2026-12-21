import { createClient } from '@supabase/supabase-js';

// Endereço e chave PÚBLICA do banco. Podem ficar no código: quem protege os
// dados são as regras de acesso (RLS) em supabase/migrations.
const url = import.meta.env.VITE_SUPABASE_URL || 'https://jveilidorzgxcoikwwmg.supabase.co';
const key = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_i2IMqxjfzQnHxOKqBuiRVQ_pNIZP6MY';

export const supabase = createClient(url, key, { auth: { detectSessionInUrl: false } });

/** Desembrulha { data, error } lançando o erro. */
export async function run(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

/** Chama a função "equipe" (cadastro, convite, redefinição e remoção). */
export async function equipe(action, payload = {}) {
  const { data, error } = await supabase.functions.invoke('equipe', { body: { action, ...payload } });
  if (error) {
    const body = await error.context?.json?.().catch(() => null);
    throw new Error(body?.error || 'Não foi possível falar com o servidor. Tente novamente.');
  }
  return data;
}

export const appLink = (path) => `${location.origin}${location.pathname}#${path}`;
