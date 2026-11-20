# Publicar o Ritmo na Vercel

Esta edição usa Next.js, npm e o projeto Supabase que já guarda as contas e os hábitos do Ritmo. A publicação troca a hospedagem da interface. Os dados sincronizados continuam no mesmo banco.

## 1. Importar o código

1. Extraia o ZIP e abra a pasta `ritmo-habits`. Envie seu conteúdo a um repositório no GitHub, incluindo `package.json`, `package-lock.json`, `.env.example` e `vercel.json`.
2. Na Vercel, abra **Add New → Project** e importe o repositório. Em **Root Directory**, selecione a pasta que contém `package.json`. Se ele estiver na raiz, mantenha a seleção padrão.
3. Confira os valores abaixo. O arquivo `vercel.json` já define os comandos de instalação e build.

| Configuração | Valor |
| --- | --- |
| Framework Preset | Next.js |
| Node.js Version | 24.x |
| Install Command | `npm ci` |
| Build Command | `npm run build` |
| Output Directory | Padrão do Next.js |

## 2. Conectar o Supabase antes do build

Em **Environment Variables**, copie os valores públicos de `.env.example` para o ambiente **Production**. O arquivo já contém os valores do projeto atual. Na Vercel, uma prévia sem essas duas variáveis abre em modo de demonstração local. Para testar login e sincronização em uma prévia, configure as duas variáveis com o projeto Supabase de teste. O build de produção exige ambas.

| Nome | Valor esperado |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL HTTPS do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Chave pública iniciada por `sb_publishable_` |

As variáveis `NEXT_PUBLIC_` são incorporadas ao JavaScript enviado ao navegador. Guarde chaves administrativas, credenciais SMTP e a chave privada de Web Push no servidor. Clique em **Deploy**. Se alterar as variáveis depois, faça um **Redeploy**. Copie o domínio de produção estável exibido na Vercel ou conecte seu domínio próprio.

## 3. Direcionar os e-mails ao endereço publicado

No projeto Supabase do Ritmo, abra **Authentication → URL Configuration**.

1. Se a Vercel for o endereço principal do app, defina **Site URL** como a URL HTTPS de produção, com `/` no fim.
2. Em **Redirect URLs**, adicione a mesma URL completa. Mantenha o endereço do site anterior caso ele continue em uso. Para desenvolvimento, também é possível adicionar `http://localhost:3000/`.
3. Em **Authentication → Emails**, confira se o SMTP tem um remetente verificado. Se você personalizou os modelos de confirmação ou recuperação, confira se o link usa a variável de verificação do Supabase e respeita o redirecionamento solicitado pelo app.
4. No novo endereço, solicite um e-mail de confirmação ou recuperação, abra o link mais recente no mesmo navegador e confira o domínio de retorno. Links de uso único já expirados exigem novo envio.

## 4. Autorizar a exclusão de conta no novo domínio

A função `ritmo-account` aceita por padrão as duas origens publicadas do Ritmo, `https://ritmo-seven-sage.vercel.app` e `https://ritmo-habits-alberico.alberico14.chatgpt.site`. Para atualizar a função no Supabase, execute os comandos abaixo na raiz do repositório.

```bash
npx supabase login
npx supabase functions deploy ritmo-account --project-ref ybqrkqcnfacjfrirjspa
```

Se `RITMO_ALLOWED_ORIGINS` já estiver configurada no Supabase, ela substitui os dois padrões. Confira a lista durante a implantação e inclua o domínio de produção. Para usar um domínio próprio, defina a lista completa em **Edge Functions → Secrets**, com as origens HTTPS exatas separadas por vírgula.

Depois do deploy, é possível verificar a autorização da Vercel no PowerShell sem entrar em uma conta.

```powershell
$resposta = Invoke-WebRequest -Method Options -Uri "https://ybqrkqcnfacjfrirjspa.supabase.co/functions/v1/ritmo-account" -Headers @{ Origin = "https://ritmo-seven-sage.vercel.app"; "Access-Control-Request-Method" = "POST" }
$resposta.StatusCode
$resposta.Headers["Access-Control-Allow-Origin"]
```

Confira o status `204` e a origem `https://ritmo-seven-sage.vercel.app`. A função também verifica a sessão, exige login recente e valida o segundo fator quando a conta o utiliza. O agendador e a função de lembretes continuam no Supabase existente. Os scripts SQL em `docs/` documentam esse banco e não precisam ser reaplicados para mudar a hospedagem.

## 5. Conferir a publicação

- Cadastre uma conta de teste com um e-mail seu, confirme o cadastro e faça a recuperação de senha no novo domínio.
- Crie um hábito, recarregue e entre em outro navegador com a mesma conta para verificar a sincronização.
- Abra o app online, faça uma marcação offline e reconecte. Confira os resultados no relatório mensal, no CSV e no PDF.
- Instale a PWA e reative os lembretes no novo endereço em cada aparelho. A demonstração, a fila offline e as permissões do navegador são locais a cada domínio. Abra o site antigo online para sincronizar alterações pendentes antes de migrar.
- Teste a exclusão apenas com uma conta descartável. O roteiro em [docs/piloto.md](docs/piloto.md) detalha as verificações de operação.

## Rodar no computador

Instale Node.js 24 e abra o terminal na pasta com `package.json`. Copie `.env.example` para `.env.local` com `Copy-Item .env.example .env.local` no PowerShell ou `cp .env.example .env.local` no macOS e no Linux.

```bash
npm ci
npm run dev
```

Abra <http://localhost:3000/>. Para testar a versão de produção localmente, encerre o servidor de desenvolvimento e execute os comandos abaixo.

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm start
```

[Configuração de build na Vercel](https://vercel.com/docs/deployments/configure-a-build) · [Redirecionamentos no Supabase](https://supabase.com/docs/guides/auth/redirect-urls) · [Publicação de Edge Functions](https://supabase.com/docs/guides/functions/deploy)
