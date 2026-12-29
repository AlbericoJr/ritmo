# Ritmo

![Visualização do Ritmo](./asset/ritmo-print.png)

O **Ritmo** é uma aplicação web para acompanhar hábitos e construir uma rotina mais consistente. O projeto transforma pequenos objetivos em uma experiência visual, simples e motivadora, permitindo registrar atividades diárias, acompanhar o progresso e visualizar a evolução ao longo do tempo.

O foco do produto é ajudar o usuário a manter constância sem pressão excessiva. Cada hábito pode ter metas, categorias, dias de prática e lembretes, oferecendo uma visão clara do que já foi realizado e do que ainda pode ser feito.

---

## Visão geral

O Ritmo foi desenvolvido para pessoas que desejam criar novas rotinas ou melhorar hábitos existentes.

Entre os principais objetivos do projeto estão:

- Facilitar o acompanhamento de hábitos no dia a dia.
- Estimular a continuidade por meio de progresso visual.
- Organizar diferentes áreas da vida em um único lugar.
- Disponibilizar uma experiência clara em computadores e celulares.
- Permitir o uso do aplicativo mesmo sem conexão com a internet.

---

## Funcionalidades

### Gestão de hábitos

- Criação de hábitos personalizados.
- Definição de nome, categoria, ícone e cor.
- Escolha dos dias em que o hábito deve ser praticado.
- Metas de conclusão diária ou por quantidade.
- Registro parcial de metas quantitativas.
- Arquivamento, reativação, edição e exclusão de hábitos.
- Busca e filtros por categoria.

### Acompanhamento

- Controle das atividades concluídas por dia.
- Sequência de dias consecutivos.
- Resumo da semana atual.
- Porcentagem de progresso.
- Calendário anual de atividades.
- Consulta detalhada de registros por data.
- Relatórios mensais com resultados e evolução.

### Relatórios e conquistas

- Exportação dos registros em formato JSON.
- Exportação mensal em planilha.
- Geração de relatório em PDF.
- Conquistas baseadas no progresso real do usuário.
- Destaques para marcos importantes de constância.

### Conta e segurança

- Cadastro e acesso com e-mail e senha.
- Recuperação de senha.
- Sessão persistente no dispositivo.
- Opção de ativação de verificação em duas etapas.
- Possibilidade de excluir a própria conta.
- Dados protegidos por autorização individual de usuário.

### Perfil e preferências

- Personalização do nome de apresentação.
- Foto de perfil ou avatar escolhido pelo usuário.
- Tema claro e tema escuro.
- Sincronização da conta entre dispositivos.
- Dados locais disponíveis para continuar usando o aplicativo sem internet.

### Lembretes

- Ativação de notificações no dispositivo.
- Horário e dias configuráveis para cada hábito.
- Avisos pensados para incentivar a prática sem excesso de conteúdo.

---

## Experiência do usuário

O painel foi organizado para apresentar rapidamente:

- Quantos hábitos devem ser concluídos no dia.
- Qual é a sequência atual.
- Como está o progresso da semana.
- Quantos hábitos estão ativos.
- Quando cada atividade foi realizada.
- Quais conquistas já foram alcançadas.

As informações são apresentadas em cartões, gráficos e calendários com uma identidade visual em verde-folha sobre papel quente, com suporte a tema claro e escuro.

---

## Tecnologias utilizadas

- React
- TypeScript
- Next.js
- CSS
- Supabase
- Banco de dados PostgreSQL
- Service Worker para suporte de instalação e acesso offline

---

## Pré-requisitos

Antes de executar o projeto, instale:

- [Node.js](https://nodejs.org/) versão 24 ou mais recente.
- [npm](https://www.npmjs.com/) — normalmente instalado junto com o Node.js.
- Git, caso queira baixar o projeto pelo terminal.

É necessário ter acesso à internet na primeira execução para instalar as dependências e acessar os recursos da conta.

---

## Como baixar o projeto

### Opção 1: Git

No terminal, execute:

```bash
git clone https://github.com/AlbericoJr/ritmo.git
cd ritmo
```

### Opção 2: Download manual

1. Abra a página do projeto no GitHub.
2. Clique em **Code**.
3. Selecione **Download ZIP**.
4. Extraia os arquivos.
5. Abra a pasta extraída no terminal ou no editor de código.

---

## Como executar localmente

### 1. Instale as dependências

Na pasta do projeto, execute:

```bash
npm ci
```

### 2. Configure o ambiente

Crie um arquivo chamado `.env.local` na pasta principal do projeto.

Copie o arquivo de exemplo `.env.example` para o novo arquivo:

```bash
copy .env.example .env.local
```

No macOS ou Linux:

```bash
cp .env.example .env.local
```

Informe no arquivo as configurações públicas necessárias para conectar o aplicativo ao Supabase:

```env
NEXT_PUBLIC_SUPABASE_URL=sua_url_do_supabase
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sua_chave_publica
```

### 3. Inicie o aplicativo

```bash
npm run dev
```

### 4. Abra no navegador

Acesse:

```text
http://localhost:3000
```

---

## Outros comandos disponíveis

### Executar a versão de produção

```bash
npm run build
npm start
```

### Verificar possíveis problemas no código

```bash
npm run lint
```

### Verificar tipos e estruturas

```bash
npm run typecheck
```

### Executar os testes automatizados

```bash
npm test
```

---

## Estrutura principal do projeto

```text
app/            páginas e estrutura principal
components/     componentes visuais e telas
config/         configuração da navegação
lib/            regras de negócio e integrações
hooks/          recursos de sincronização e comportamento
public/         ícones, imagens e arquivos públicos
styles/         temas e estilos da interface
supabase/       configuração e funções do Supabase
tests/          testes automatizados
docs/           documentação e scripts relacionados ao banco
asset/          imagens utilizadas na documentação
```

---

## Sobre o projeto

O Ritmo foi criado como uma aplicação completa de acompanhamento de hábitos, com foco em usabilidade, consistência e evolução pessoal.

O projeto reúne interface responsiva, gerenciamento de estado, armazenamento local, sincronização de dados, autenticação de usuários, relatórios, exportação de resultados e suporte a instalação como aplicativo.

Além da demonstração local, a aplicação pode trabalhar com uma conta autenticada para sincronizar hábitos e registros entre dispositivos.

---

## Status

Projeto em desenvolvimento contínuo, com novas melhorias e funcionalidades planejadas para aprimorar a experiência do usuário.
