# Operação do piloto privado

## Acesso e autenticação

- A demonstração pode ser aberta pelo endereço do app. Cada participante cria uma conta por e-mail no Supabase para sincronizar seus hábitos.
- Em **Authentication → URL Configuration**, use o domínio de produção da Vercel, com HTTPS e barra final, como Site URL e como redirect permitido. Na Edge Function `ritmo-account`, configure a variável `RITMO_ALLOWED_ORIGINS` com as origens HTTPS exatas autorizadas para exclusão de conta (separadas por vírgula).
- Configure um remetente verificado em **Authentication → Emails → SMTP Settings**. Use o mesmo navegador para pedir a recuperação de senha e abrir o link.
- Antes de ampliar o acesso, confirme cadastro por e-mail, recuperação de senha e MFA com contas de teste controladas. Crie um hábito com uma meta parcial, recarregue, edite offline, sincronize e confira o relatório. Ative notificações em um aparelho real e agende um lembrete próximo.
- Teste a exclusão por último com uma conta de teste destinada a isso. Entre novamente, confirme o segundo fator se estiver ativo e exclua a conta em até 15 minutos. Confira que o acesso, o histórico e a inscrição de lembretes foram removidos. Preserve qualquer arquivo exportado necessário para a verificação.

[Configuração de URLs](https://supabase.com/docs/guides/auth/redirect-urls) · [SMTP](https://supabase.com/docs/guides/auth/auth-smtp)

## Lembretes

O agendador chama a função de lembretes a cada minuto. O monitor verifica a cada cinco minutos se houve resposta bem-sucedida nos cinco minutos anteriores, incluindo a gravação dos resultados da fila. O primeiro intervalo sem sucesso gera `ritmo_reminders_unhealthy` em **Logs → Postgres**. A recuperação gera `ritmo_reminders_recovered`. A tabela `ritmo_private.reminder_health` mostra a última verificação e o último sucesso observados. O envio do alerta para um canal externo depende da escolha e configuração desse canal.

Em caso de alerta, verifique as duas tarefas em **Integrations → Cron**, os logs de `ritmo-reminders` em **Edge Functions** e a presença dos segredos de lembretes no Vault (`ritmo_push_private`, `ritmo_push_public`, `ritmo_push_cron_token` e `ritmo_reminders_url`). Para bancos já existentes, aplique [`docs/ritmo-hardening.sql`](./ritmo-hardening.sql) para habilitar os limites por conta e a janela de virada da meia-noite. Preserve o conteúdo dos segredos. Uma resposta bem-sucedida verifica o caminho do servidor. O recebimento de uma notificação exige um teste em aparelho compatível.

## Cópia de segurança e recuperação

O projeto está no plano Free. Para o piloto, programe exportações lógicas com o Supabase CLI e armazene-as em local criptografado e de acesso restrito. Use uma janela de baixa atividade e proteja a string de conexão como credencial.

1. Exporte esquema, dados e papéis com os comandos de [backup e restauração do Supabase CLI](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore). Verifique as etapas para `auth` e inclua a recuperação das tabelas privadas do Ritmo.
2. Mantenha um inventário separado de Auth, SMTP, Edge Functions, Vault e Cron. Reconfigure esses serviços conforme necessário após restaurar.
3. Restaure em uma instância isolada, com agendadores de envio desligados e sem notificações para usuários. Compare contagens e amostras de hábitos, marcações e quantidades. Valide isolamento entre contas, login e exclusão em cascata.
4. Registre a data, o tempo de recuperação e a quantidade de dados entre a última cópia e o incidente. Combine a frequência das cópias e o tempo de retenção antes de abrir o acesso.

O ensaio local usa contas e hábitos fictícios. Uma restauração de um backup do ambiente ativo ainda precisa ser feita em uma instância isolada com acesso autorizado.

[Backups no Supabase](https://supabase.com/docs/guides/platform/backups)
