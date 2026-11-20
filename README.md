# Ritmo — hábitos que transformam

Aplicativo responsivo em **React + TypeScript + CSS**, com temas claro e escuro em azul e violeta, servido pelo Next.js e integrado ao Supabase Auth e Postgres. Interface em português, clara e escura, com ícones Lucide e fonte DM Sans local.

## O que funciona

- Cadastro, login por e-mail e senha, sessão persistente e recuperação de senha via Supabase Auth.
- Verificação em duas etapas por TOTP, com cadastro por QR code e proteção no banco.
- Hábitos livres: nome, pequena meta, categoria, ícone, cor e dias de prática.
- Sugestão automática de ícone/cor/categoria por palavras do nome; sem IA ou API paga.
- Marcação por dia com metas de conclusão ou quantidade, incluindo registros parciais e unidades personalizadas.
- Lembretes por hábito com fuso horário, dias selecionados e Web Push por dispositivo.
- PWA instalável, acesso offline após carregar o app e fila local para alterações da conta.
- Relatórios mensais com metas atingidas, valores registrados e exportação CSV e PDF.
- Calendário anual no estilo contribuições do GitHub; filtro por hábito e consulta por data.
- Sequência de cada hábito, sequência geral, porcentagem de cada semana e gráfico da semana atual.
- Edição, arquivamento, reativação, exclusão confirmada, busca e filtros.
- Conquistas calculadas com registros reais, detalhes do hábito, perfil e exportação JSON.
- Modo de demonstração identificado, com dados locais persistentes e isolados da conta.
- Foto de perfil ou avatar sincronizado entre dispositivos.
- Contas novas começam vazias. A demonstração não é enviada automaticamente ao banco.
- O painel diferencia alterações guardadas no dispositivo e alterações sincronizadas.

## Executar

Use Node.js 24 e npm. Antes de instalar as dependências, copie `.env.example` para `.env.local`. O arquivo `package-lock.json` registra as versões das dependências.

```bash
npm ci
npm run dev
npm run typecheck
npm test
npm run build
```

Abra <http://localhost:3000/>. Para preparar as variáveis, publicar na Vercel e autorizar o domínio no Supabase, siga [COMO-RODAR.md](COMO-RODAR.md).

## Organização do código

| Pasta | Responsabilidade |
| --- | --- |
| app/ | Rotas, metadados e entrada dos estilos |
| components/app/ | Composição do painel e controle de diálogos |
| components/layout/ | Navegação, cabeçalho e rodapé |
| components/dashboard/ | Resumos, mapa anual, gráficos e conquistas |
| components/habits/ | Lista, cartões, formulário, detalhes e registro de metas |
| components/auth/ | Login, cadastro, autenticação em duas etapas e exclusão de conta |
| components/profile/ | Foto, avatares e configurações |
| components/reports/ | Relatório mensal e exportações |
| components/shared/ | Marca, ícones, modal, ajuda e carregamento |
| components/ui/ | Componentes da biblioteca de interface |
| hooks/ | Hábitos, sincronização, instalação e perfil |
| lib/ | Regras de hábitos, dados offline, Supabase e geração de relatórios |
| config/ | Navegação do aplicativo |
| styles/ | Cores e estilos separados por área |
| supabase/functions/ | Funções executadas no servidor |
| docs/ | Esquema SQL e roteiro de operação |
| tests/ | Testes automatizados das regras e da PWA |

As cores principais estão em styles/tokens.css. Cada tema define fundo, superfície, texto, bordas e destaques. As cores escolhidas para os hábitos ficam nos estilos tone e continuam identificadas pelos mesmos valores do banco.

## Supabase

Projeto conectado: `ritmo-habits`, região São Paulo (`sa-east-1`).

- `lib/supabase.ts` usa somente URL e chave **publishable**. Essa chave é pública por definição e não concede acesso aos hábitos sem uma sessão autorizada.
- `lib/database.types.ts` contém os tipos gerados do banco.
- `docs/schema.sql` documenta o esquema original. `docs/ritmo-v2.sql` contém a evolução de metas e lembretes. Aplique `docs/ritmo-avatars.sql` depois desses arquivos para habilitar as fotos e avatares.
- `habits` pertence ao usuário autenticado; `habit_checkins` usa chave composta de hábito/dia para impedir duplicação.
- RLS em ambas as tabelas; leitura, atualização, exclusão e inserção dependem de `auth.uid()` corresponder ao proprietário.
- Uma chave estrangeira composta impede vincular uma marcação ao hábito de outra conta.
- Acesso anônimo às tabelas é negado. Metadados editáveis de perfil não participam da autorização.
- O SDK do Supabase gerencia a sessão. O IndexedDB guarda uma cópia dos hábitos e as alterações pendentes por conta. O cache de leitura fica vinculado à sessão que o autorizou.
- Chaves secretas, `service_role`, tokens de gerenciamento e credenciais Git não entram no código.

### Autenticação por e-mail

O Ritmo usa e-mail e senha. A confirmação de cadastro e a recuperação de senha dependem do envio de e-mails pelo Supabase.

1. Em **Authentication > URL Configuration**, configure a Site URL e os redirecionamentos permitidos para o domínio de produção, conforme [COMO-RODAR.md](COMO-RODAR.md).
2. Em **Authentication > Emails > SMTP Settings**, configure o provedor de e-mail e o remetente verificado. As credenciais ficam no painel. Confira a entrega de confirmação e recuperação com uma caixa sob seu controle.
3. Abra o link de recuperação no navegador que iniciou a solicitação. O fluxo PKCE usa o verificador guardado nesse navegador.

[Configuração de SMTP](https://supabase.com/docs/guides/auth/auth-smtp)

A conta de hábitos usa Supabase Auth.

### Instalação, sincronização e lembretes

Em **Configurações**, use **Instalar Ritmo** ou consulte as instruções do navegador. Abra o app e carregue seus hábitos com internet para preparar o uso offline. Ao recuperar a conexão com o Ritmo aberto, as alterações seguem na ordem em que foram registradas. Se dois aparelhos alterarem a mesma quantidade no mesmo dia, prevalece a última sincronização.

Use **Ativar notificações** em cada aparelho que deve receber avisos. Depois, defina o horário no hábito. O servidor verifica os lembretes a cada minuto e envia avisos para hábitos programados que ainda estejam pendentes. A mensagem da tela bloqueada usa texto genérico. No iPhone e no iPad, abra o Ritmo pela tela inicial para ativar notificações em navegadores compatíveis.

O trabalho `ritmo-habit-reminders` usa pg_cron e pg_net para chamar `ritmo-reminders`. O Vault guarda `ritmo_push_private`, `ritmo_push_public` e `ritmo_push_cron_token`. O agendador usa o token dedicado e a função usa as credenciais de serviço do ambiente Supabase. A fila privada evita repetir avisos para o mesmo hábito, dia e dispositivo.

## Como os números são calculados

- A semana vai de **segunda a domingo** e inclui os dias futuros da semana na meta.
- O hábito só conta na meta a partir da sua criação e em seus dias de prática.
- A sequência do hábito ignora dias de descanso. O dia atual pendente não interrompe a sequência até terminar.
- A sequência geral é de dias corridos com pelo menos uma conclusão. Uma meta quantitativa conta quando a quantidade registrada atinge o objetivo salvo para aquele dia.
- O relatório mensal considera os dias decorridos e soma as quantidades por unidade. Mudanças na meta ou unidade preservam o histórico de registros já feitos.
- A intensidade do mapa representa a proporção entre conclusões e hábitos previstos naquele dia. Registros históricos preservados continuam visíveis.
- Datas são datas locais do dispositivo; somar dias usa calendário UTC para evitar erros de horário de verão. O painel inicia com a data local do navegador.
- Alterar dias de prática recalcula porcentagens históricas segundo a frequência atual. Um histórico de mudanças de agenda é uma evolução futura.
- Arquivar mantém as conclusões. A meta atual considera somente hábitos ativos. Reativar volta a usar a programação vigente, sem calendário de pausas.

## Validação desta versão

- A suíte automatizada cobre datas, metas, sequências, relatórios, fila offline, service worker e autorização de exclusão de conta por origem, sessão e segundo fator.
- Verifique a entrega dos lembretes em um dispositivo inscrito no novo domínio.
- A confirmação e a recuperação por e-mail dependem da configuração externa acima.

## Piloto privado

Consulte [o roteiro de operação do piloto](docs/piloto.md) para configurar o acesso, verificar os lembretes e preparar backups. A migração [ritmo-operations.sql](docs/ritmo-operations.sql) acompanha a saúde do agendador. O aviso de privacidade fica em `/privacidade`.

A Edge Function `ritmo-account` verifica a identidade, a entrada recente e o segundo fator antes de remover a própria conta. Os vínculos do banco removem os hábitos, as marcações e as inscrições de lembrete em cascata.
