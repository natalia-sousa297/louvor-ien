import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Clock, Music2 } from 'lucide-react';
import { supabase, equipe } from '../lib/supabase.js';
import { leave } from '../lib/offline.js';
import { Field, Loading, toast } from '../components/ui.jsx';

const Card = ({ title, sub, children }) => (
  <div className="auth">
    <div className="auth-card">
      <span className="logo"><Music2 size={26} /></span>
      <h1>{title}</h1>
      <p className="muted">{sub}</p>
      {children}
    </div>
  </div>
);

export function useSubmit(fn) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await fn(Object.fromEntries(new FormData(e.target)));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, submit };
}
export const ErrorText = ({ children }) => (children ? <p className="error" role="alert">{children}</p> : null);

const Password = ({ label = 'Senha', fresh }) => (
  <Field label={label} hint={fresh ? 'Pelo menos 8 caracteres' : undefined}>
    <input name="password" type="password" required minLength={fresh ? 8 : undefined} maxLength={72}
      autoComplete={fresh ? 'new-password' : 'current-password'} />
  </Field>
);

async function login(email, password) {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error)
    throw new Error(
      error.code === 'invalid_credentials' ? 'E-mail ou senha incorretos.' : 'Não foi possível entrar. Tente novamente.',
    );
}

export function Entrar() {
  const [mode, setMode] = useState('entrar');
  const signup = mode === 'cadastro';
  const f = useSubmit(async (d) => {
    if (signup) await equipe('signup', d);
    await login(d.email, d.password);
  });
  return (
    <Card title="Ministério de Louvor IEN" sub={signup ? 'Crie sua conta. O administrador vai liberar seu acesso.' : 'Entre para acessar as cifras da equipe.'}>
      <form onSubmit={f.submit} key={mode}>
        {signup && <Field label="Nome"><input name="name" required maxLength={120} autoComplete="name" /></Field>}
        <Field label="E-mail"><input name="email" type="email" required autoComplete="email" /></Field>
        <Password fresh={signup} />
        <ErrorText>{f.error}</ErrorText>
        <button className="btn primary block" disabled={f.busy}>{f.busy ? 'Aguarde…' : signup ? 'Criar conta' : 'Entrar'}</button>
      </form>
      <button className="link" onClick={() => setMode(signup ? 'entrar' : 'cadastro')}>
        {signup ? 'Já tenho conta' : 'Não tenho conta: pedir acesso'}
      </button>
      {!signup && <p className="muted fine">Esqueceu a senha? Peça ao administrador um link para criar outra.</p>}
    </Card>
  );
}

export function Pendente({ profile, retry }) {
  const [busy, setBusy] = useState(false);
  return (
    <Card
      title={profile ? 'Aguardando aprovação' : 'Acesso encerrado'}
      sub={profile ? `${profile.name}, seu cadastro foi recebido. Assim que o administrador aprovar, as cifras aparecem aqui.` : 'Esta conta não faz mais parte da equipe. Fale com o administrador.'}
    >
      {profile && (
        <button className="btn primary block" disabled={busy} onClick={async () => { setBusy(true); await retry(); setBusy(false); }}>
          <Clock size={16} /> {busy ? 'Verificando…' : 'Verificar novamente'}
        </button>
      )}
      <button className="link" onClick={() => leave(supabase)}>Sair</button>
    </Card>
  );
}

export function Convite() {
  const { token } = useParams();
  const nav = useNavigate();
  const [invite, setInvite] = useState(null);
  const [bad, setBad] = useState('');
  useEffect(() => {
    equipe('invite', { token }).then(setInvite, (e) => setBad(e.message));
  }, [token]);
  const f = useSubmit(async (d) => {
    await supabase.auth.signOut({ scope: 'local' });
    await equipe('signup', { ...d, token });
    await login(invite.email, d.password);
    nav('/', { replace: true });
  });
  if (bad)
    return (
      <Card title="Convite indisponível" sub={bad}>
        <button className="btn primary block" onClick={() => nav('/', { replace: true })}>Ir para o login</button>
      </Card>
    );
  if (!invite) return <Loading full />;
  return (
    <Card title="Você foi convidado(a)!" sub="Crie sua senha para entrar na biblioteca de cifras da equipe.">
      <form onSubmit={f.submit}>
        <Field label="Nome"><input name="name" required maxLength={120} defaultValue={invite.name} autoComplete="name" /></Field>
        <Field label="E-mail"><input value={invite.email} readOnly autoComplete="username" /></Field>
        <Password label="Crie uma senha" fresh />
        <ErrorText>{f.error}</ErrorText>
        <button className="btn primary block" disabled={f.busy}>{f.busy ? 'Aguarde…' : 'Entrar na equipe'}</button>
      </form>
    </Card>
  );
}

export function Redefinir() {
  const { token } = useParams();
  const nav = useNavigate();
  const [verified, setVerified] = useState(false);
  const f = useSubmit(async ({ password }) => {
    if (!verified) {
      const { error } = await supabase.auth.verifyOtp({ token_hash: token, type: 'recovery' });
      if (error) throw new Error('Este link já foi usado ou expirou. Peça outro ao administrador.');
      setVerified(true); // se a senha for recusada, o link não é gasto de novo
    }
    await changePassword(password);
    toast('Senha alterada!');
    nav('/', { replace: true });
  });
  return (
    <Card title="Criar nova senha" sub="Escolha a senha que você vai usar para entrar.">
      <form onSubmit={f.submit}>
        <Password label="Nova senha" fresh />
        <ErrorText>{f.error}</ErrorText>
        <button className="btn primary block" disabled={f.busy}>{f.busy ? 'Aguarde…' : 'Salvar e entrar'}</button>
      </form>
    </Card>
  );
}

export async function changePassword(password) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error)
    throw new Error(
      { same_password: 'Escolha uma senha diferente da atual.', weak_password: 'Senha muito fraca. Escolha outra.' }[error.code] ||
        'Não foi possível alterar a senha. Saia, entre novamente e tente outra vez.',
    );
}
