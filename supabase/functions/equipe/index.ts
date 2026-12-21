// Cadastro com aprovação, convites, redefinição de senha e remoção de integrantes.
// Publicada com verify_jwt desligado porque o cadastro é feito por quem ainda não tem
// login; as ações de administrador conferem a sessão aqui dentro.
import { createClient } from "jsr:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const MAX_PENDING = 50;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
class Fail extends Error {}
const text = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");

async function requireAdmin(req: Request) {
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer /, "");
  const { data } = await db.auth.getUser(jwt);
  if (!data?.user) throw new Fail("Entre novamente para continuar.");
  const { data: p } = await db.from("profiles").select("role,status").eq("id", data.user.id).maybeSingle();
  if (p?.role !== "admin" || p?.status !== "aprovado") throw new Fail("Apenas administradores podem fazer isso.");
  return data.user.id;
}

async function validInvite(token: string) {
  if (!token) return null;
  const { data } = await db.from("invites").select("id,name,email,role").eq("token", token)
    .is("used_at", null).gt("expires_at", new Date().toISOString()).maybeSingle();
  if (!data) throw new Fail("Este convite já foi usado ou expirou. Peça um novo ao administrador.");
  return data;
}

async function signup(b: Record<string, unknown>) {
  const invite = await validInvite(text(b.token));
  const name = text(b.name, 120) || invite?.name || "";
  const email = invite?.email ?? text(b.email).toLowerCase();
  const password = typeof b.password === "string" ? b.password : "";
  if (!name) throw new Fail("Informe seu nome.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Fail("Informe um e-mail válido.");
  if (password.length < 8 || password.length > 72) throw new Fail("A senha precisa ter de 8 a 72 caracteres.");

  if (invite) {
    // Reserva o convite: só uma pessoa consegue usá-lo.
    const { data } = await db.from("invites").update({ used_at: new Date().toISOString() })
      .eq("id", invite.id).is("used_at", null).select("id");
    if (!data?.length) throw new Fail("Este convite já foi usado.");
  } else {
    const { count } = await db.from("profiles").select("id", { count: "exact", head: true }).eq("status", "pendente");
    if ((count ?? 0) >= MAX_PENDING) throw new Fail("Há muitos cadastros aguardando. Fale com o administrador.");
  }
  const release = () => invite && db.from("invites").update({ used_at: null }).eq("id", invite.id);

  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { name } });
  if (error || !data.user) {
    await release();
    if (error?.code === "email_exists") throw new Fail("Este e-mail já tem cadastro. Use a tela de login.");
    if (error?.code === "weak_password") throw new Fail("Senha muito fraca. Escolha outra.");
    console.error(error);
    throw new Fail("Não foi possível criar o cadastro.");
  }
  const { error: e2 } = await db.from("profiles").insert({
    id: data.user.id, name, email, role: invite?.role ?? "musico", status: invite ? "aprovado" : "pendente",
  });
  if (e2) {
    console.error(e2);
    await db.auth.admin.deleteUser(data.user.id);
    await release();
    throw new Fail("Não foi possível criar o cadastro.");
  }
  return { status: invite ? "aprovado" : "pendente", email };
}

async function resetLink(req: Request, b: Record<string, unknown>) {
  await requireAdmin(req);
  const { data: p } = await db.from("profiles").select("email").eq("id", text(b.id)).maybeSingle();
  if (!p) throw new Fail("Integrante não encontrado.");
  const { data, error } = await db.auth.admin.generateLink({ type: "recovery", email: p.email });
  if (error) { console.error(error); throw new Fail("Não foi possível gerar o link."); }
  return { token: data.properties.hashed_token };
}

async function remove(req: Request, b: Record<string, unknown>) {
  const me = await requireAdmin(req);
  const id = text(b.id);
  if (id === me) throw new Fail("Você não pode remover a si mesmo.");
  const { data: p } = await db.from("profiles").select("id").eq("id", id).maybeSingle();
  if (!p) throw new Fail("Integrante não encontrado.");
  const { error } = await db.auth.admin.deleteUser(id);
  if (error) { console.error(error); throw new Fail("Não foi possível remover."); }
  return { ok: true };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const reply = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
  try {
    const b = await req.json().catch(() => ({}));
    switch (b.action) {
      case "invite": {
        const i = await validInvite(text(b.token));
        if (!i) throw new Fail("Convite inválido.");
        return reply({ name: i.name, email: i.email });
      }
      case "signup": return reply(await signup(b));
      case "reset_link": return reply(await resetLink(req, b));
      case "remove": return reply(await remove(req, b));
      default: throw new Fail("Ação desconhecida.");
    }
  } catch (e) {
    if (e instanceof Fail) return reply({ error: e.message }, 400);
    console.error(e);
    return reply({ error: "Erro inesperado. Tente novamente." }, 500);
  }
});
