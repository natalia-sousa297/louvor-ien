import { useState } from 'react';
import { FileDown, LogOut } from 'lucide-react';
import { useApp } from '../lib/ctx.js';
import { run, supabase } from '../lib/supabase.js';
import { Field, PageHead, toast } from '../components/ui.jsx';
import { changePassword, ErrorText, useSubmit } from './Auth.jsx';
import { libraryPdf } from '../lib/pdf.js';

export default function Settings() {
  const { profile, setProfile, admin, ministry, setData, songs } = useApp();
  const [busy, setBusy] = useState(false);
  const name = useSubmit(async (d) => {
    const n = d.name.trim();
    if (!n) throw new Error('Informe seu nome.');
    await run(supabase.from('profiles').update({ name: n }).eq('id', profile.id));
    setProfile({ ...profile, name: n });
    toast('Nome atualizado!');
  });
  const pass = useSubmit(async (d) => {
    if (d.password !== d.again) throw new Error('As duas senhas não são iguais.');
    await changePassword(d.password);
    document.getElementById('senha')?.reset();
    toast('Senha alterada!');
  });
  const min = useSubmit(async (d) => {
    const n = d.ministry.trim();
    if (!n) throw new Error('Informe o nome do ministério.');
    await run(supabase.from('settings').update({ ministry_name: n }).eq('id', 1));
    setData((x) => ({ ...x, ministry: n }));
    toast('Nome do ministério atualizado!');
  });
  const pdf = async () => {
    setBusy(true);
    try {
      await libraryPdf([...songs].sort((a, b) => a.title.localeCompare(b.title, 'pt', { sensitivity: 'base' })));
    } catch (e) { console.error(e); toast('Não foi possível gerar o PDF.', true); }
    setBusy(false);
  };
  return (
    <div className="narrow">
      <PageHead title="Ajustes" sub="Sua conta e as preferências da biblioteca." />
      <div className="card pad">
        <h2>Minha conta</h2>
        <p className="muted">{profile.email} · {admin ? 'Administrador' : 'Músico'}</p>
        <form onSubmit={name.submit} className="inline">
          <Field label="Nome"><input name="name" defaultValue={profile.name} required maxLength={120} /></Field>
          <button className="btn primary" disabled={name.busy}>Salvar</button>
        </form>
        <ErrorText>{name.error}</ErrorText>
      </div>
      <div className="card pad">
        <h2>Alterar senha</h2>
        <form onSubmit={pass.submit} id="senha">
          <input type="email" value={profile.email} readOnly hidden autoComplete="username" />
          <div className="fields">
            <Field label="Nova senha"><input name="password" type="password" minLength={8} maxLength={72} required autoComplete="new-password" /></Field>
            <Field label="Repita a nova senha"><input name="again" type="password" minLength={8} maxLength={72} required autoComplete="new-password" /></Field>
          </div>
          <ErrorText>{pass.error}</ErrorText>
          <button className="btn primary" disabled={pass.busy}>Alterar senha</button>
        </form>
      </div>
      {admin && (
        <div className="card pad">
          <h2>Ministério</h2>
          <form onSubmit={min.submit} className="inline">
            <Field label="Nome exibido no app"><input name="ministry" defaultValue={ministry} required maxLength={80} /></Field>
            <button className="btn primary" disabled={min.busy}>Salvar</button>
          </form>
          <ErrorText>{min.error}</ErrorText>
        </div>
      )}
      <div className="card pad">
        <h2>Biblioteca em PDF</h2>
        <p className="muted">Baixe todas as cifras em um único arquivo, com índice. Serve também como cópia de segurança.</p>
        <button className="btn" disabled={busy || !songs.length} onClick={pdf}><FileDown size={17} /> {busy ? 'Gerando…' : 'Baixar biblioteca'}</button>
      </div>
      <button className="btn" onClick={() => { location.hash = '#/'; supabase.auth.signOut({ scope: 'local' }); }}><LogOut size={17} /> Sair da conta</button>
    </div>
  );
}
