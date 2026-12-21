import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, KeyRound, MessageCircle, Mail, Trash2, UserPlus, Users } from 'lucide-react';
import { useApp } from '../lib/ctx.js';
import { appLink, equipe, run, supabase } from '../lib/supabase.js';
import { copy, Field, Loading, PageHead, toast } from '../components/ui.jsx';
import { ErrorText, useSubmit } from './Auth.jsx';

const ROLES = { musico: 'Músico', admin: 'Administrador' };

/** Mensagem pronta com link pessoal, para o admin enviar. */
function SendBox({ msg, onClose }) {
  return (
    <div className="send" role="status">
      <strong>{msg.title}</strong>
      <p className="muted">{msg.hint}</p>
      <textarea readOnly rows={5} value={msg.text} onFocus={(e) => e.target.select()} aria-label="Mensagem" />
      <div className="row">
        <a className="btn primary small" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(msg.text)}`}><MessageCircle size={15} /> WhatsApp</a>
        <a className="btn small" href={`mailto:${msg.email}?subject=${encodeURIComponent(msg.subject)}&body=${encodeURIComponent(msg.text)}`}><Mail size={15} /> E-mail</a>
        <button type="button" className="btn small" onClick={() => copy(msg.text)}><Copy size={15} /> Copiar</button>
        <button type="button" className="btn small ghost" onClick={onClose}>Fechar</button>
      </div>
    </div>
  );
}

export default function Team() {
  const { profile, ministry } = useApp();
  const [people, setPeople] = useState(null);
  const [invites, setInvites] = useState([]);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    try {
      const [p, i] = await Promise.all([
        run(supabase.from('profiles').select('*').order('created_at')),
        run(supabase.from('invites').select('*').is('used_at', null).gt('expires_at', new Date().toISOString()).order('created_at')),
      ]);
      setPeople(p);
      setInvites(i);
    } catch { toast('Não foi possível carregar a equipe.', true); setPeople((p) => p || []); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const act = async (id, fn, ok) => {
    setBusy(id);
    try { await fn(); if (ok) toast(ok); await load(); }
    catch (e) { toast(e.message, true); }
    finally { setBusy(''); }
  };
  const inviteMsg = (i) => setMsg({
    where: 'invite', title: `Convite de ${i.name} pronto!`, email: i.email, subject: `Convite — ${ministry}`,
    hint: 'Envie esta mensagem para a pessoa. O link é pessoal, vale por 14 dias e só funciona uma vez.',
    text: `Olá, ${i.name}! Você foi convidado(a) para a biblioteca de cifras do ${ministry}.\n\nCrie sua senha neste link:\n${appLink(`/convite/${i.token}`)}`,
  });
  const form = useSubmit(async (d) => {
    const email = d.email.trim().toLowerCase();
    if (people?.some((p) => p.email === email)) throw new Error('Esta pessoa já tem cadastro. Veja a lista abaixo.');
    if (invites.some((i) => i.email === email)) throw new Error('Já existe um convite aberto para este e-mail. Veja a lista abaixo.');
    const row = await run(supabase.from('invites').insert({ name: d.name.trim(), email, role: d.role }).select().single());
    inviteMsg(row);
    document.getElementById('convite')?.reset();
    await load();
  });
  const resetPassword = (p) => act(p.id, async () => {
    const { token } = await equipe('reset_link', { id: p.id });
    setMsg({
      where: p.id, title: `Nova senha para ${p.name}`, email: p.email, subject: 'Criar nova senha',
      hint: 'Envie só para esta pessoa: quem abrir o link define a senha da conta. Vale por pouco tempo (cerca de 1 hora) e uma única vez.',
      text: `Olá, ${p.name}! Crie sua nova senha da biblioteca de cifras neste link:\n${appLink(`/redefinir/${token}`)}`,
    });
  });
  const set = (p, role, status, ok) => act(p.id, () => run(supabase.rpc('set_member', { member: p.id, new_role: role, new_status: status })), ok);
  const remove = (p) => confirm(`Remover ${p.name} da equipe? A conta será apagada e a pessoa perde o acesso.`) && act(p.id, () => equipe('remove', { id: p.id }), 'Integrante removido.');

  const pending = people?.filter((p) => p.status === 'pendente') || [];
  const members = people?.filter((p) => p.status === 'aprovado') || [];
  const Person = ({ p, children }) => (
    <>
      <div className="person">
        <span className="avatar">{p.name[0]?.toUpperCase()}</span>
        <span className="item-text"><strong>{p.name} {p.id === profile.id && <em>(você)</em>}</strong><small>{p.email}</small></span>
        <span className="row person-acts">{children}</span>
      </div>
      {msg?.where === p.id && <SendBox msg={msg} onClose={() => setMsg(null)} />}
    </>
  );

  return (
    <div className="narrow">
      <PageHead title="Equipe" sub="Convide integrantes e defina quem pode administrar o repertório." />
      {pending.length > 0 && (
        <div className="card list alert">
          <h2><Users size={18} /> Aguardando sua aprovação ({pending.length})</h2>
          {pending.map((p) => (
            <Person key={p.id} p={p}>
              <button className="btn primary small" disabled={busy === p.id} onClick={() => set(p, 'musico', 'aprovado', `${p.name} foi aprovado(a)!`)}><Check size={15} /> Aprovar</button>
              <button className="btn small" disabled={busy === p.id} onClick={() => remove(p)}><Trash2 size={15} /> Recusar</button>
            </Person>
          ))}
        </div>
      )}
      <div className="card pad">
        <h2>Convidar integrante</h2>
        <p className="muted">Informe nome, e-mail e perfil — o app gera um link pessoal para você enviar, e a pessoa cria a própria senha já aprovada.</p>
        <form id="convite" onSubmit={form.submit}>
          <div className="fields">
            <Field label="Nome"><input name="name" required maxLength={120} placeholder="Nome do integrante" autoComplete="off" /></Field>
            <Field label="E-mail"><input name="email" type="email" required placeholder="integrante@email.com" autoComplete="off" /></Field>
            <Field label="Tipo de usuário" wide>
              <select name="role">
                <option value="musico">Músico — vê e transpõe cifras, favorita e consulta setlists</option>
                <option value="admin">Administrador — também gerencia músicas, setlists e equipe</option>
              </select>
            </Field>
          </div>
          <ErrorText>{form.error}</ErrorText>
          <button className="btn primary" disabled={form.busy}><UserPlus size={17} /> {form.busy ? 'Gerando…' : 'Gerar convite'}</button>
        </form>
        {msg?.where === 'invite' && <SendBox msg={msg} onClose={() => setMsg(null)} />}
      </div>
      {invites.length > 0 && (
        <div className="card list">
          <h2><Mail size={18} /> Convites enviados ({invites.length})</h2>
          {invites.map((i) => (
            <Person key={i.id} p={i}>
              <span className="badge sand">{ROLES[i.role]}</span>
              <button className="btn small" onClick={() => { inviteMsg(i); setMsg((m) => ({ ...m, where: i.id })); }}><Copy size={15} /> Ver link</button>
              <button className="btn small" disabled={busy === i.id} onClick={() => act(i.id, () => run(supabase.from('invites').delete().eq('id', i.id)), 'Convite cancelado.')}><Trash2 size={15} /> Cancelar</button>
            </Person>
          ))}
        </div>
      )}
      <div className="card list">
        <h2><Users size={18} /> Integrantes ({members.length})</h2>
        {!people && <Loading />}
        {members.map((p) => {
          const me = p.id === profile.id;
          return (
            <Person key={p.id} p={p}>
              {!me && <span className="badge">Aprovado</span>}
              <select aria-label={`Perfil de ${p.name}`} value={p.role} disabled={me || busy === p.id} onChange={(e) => set(p, e.target.value, 'aprovado', 'Perfil alterado.')}>
                {Object.entries(ROLES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
              {!me && <button className="btn small" title="Gerar link de nova senha" disabled={busy === p.id} onClick={() => resetPassword(p)}><KeyRound size={15} /> Senha</button>}
              {!me && <button className="btn small" disabled={busy === p.id} onClick={() => remove(p)}><Trash2 size={15} /> Remover</button>}
            </Person>
          );
        })}
      </div>
    </div>
  );
}
