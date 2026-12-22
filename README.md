# Louvor IEN — biblioteca de cifras

Aplicativo de cifras da equipe: biblioteca por tom, transposição, capotraste, setlists, favoritos, tela cheia com rolagem automática, PDF e gestão da equipe com aprovação do administrador.

- **App:** React + Vite, publicado no GitHub Pages a cada envio para `main`.
- **Banco, login e permissões:** Supabase (`supabase/`).

## Publicar
Em **Settings → Pages → Build and deployment → Source**, escolha **GitHub Actions**. Depois, em **Actions → Publicar no GitHub Pages → Run workflow**.

## Acesso
- Sem conta, a pessoa pede acesso e fica **pendente** até um administrador aprovar em *Equipe*.
- Com o link de convite (uso único, 14 dias), já entra aprovada, com o perfil escolhido.
- Esqueceu a senha: um administrador gera um link em *Equipe → Senha*.

As cifras ficam **somente no banco**, visíveis apenas para integrantes aprovados; não as coloque neste repositório. A chave em `src/lib/supabase.js` é pública por natureza: quem protege os dados são as regras em `supabase/migrations`.

## Sem internet
Depois de aberto uma vez com internet, o app e as cifras ficam guardados no aparelho (`sw.template.js` e `src/lib/offline.js`). Editar, favoritar e gerir a equipe exigem conexão. Sair da conta apaga a cópia.

## Formato da cifra
```
[Refrão] entra bateria
G        D/F#
Letra da música
```
`*negrito*`, `{u:sublinhado}`, `{vermelho:texto}` (também azul, verde, laranja, roxo, cinza).

## Desenvolver
```
npm install
npm run dev
npm test
```
