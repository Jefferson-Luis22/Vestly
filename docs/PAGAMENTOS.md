# Acesso vitalício em homologação

O preço de tabela é R$ 159,90 em pagamento único. Apenas o ambiente de teste do Mercado Pago está previsto neste fluxo. Não ativar vendas. Uma aprovação de teste não comprova pagamento em produção.

## Como o pedido é autorizado

1. Na conta autenticada, **Perfil → Acesso vitalício** consulta o pedido pelo usuário da sessão. O banco calcula o preço em centavos e limita o desconto a 1.500 pontos-base (15%). O desconto é truncado em centavos. Com o limite máximo, o total é R$ 135,92.
2. A função `checkout` exige usuário de teste autorizado, token de teste, origem e retorno HTTPS configurados. A RPC privada ao servidor reconfere código e total. Uma reserva por comprador e o bloqueio da linha do cupom evitam reservar a última unidade duas vezes. Uma autorização temporária de 90 segundos limita a criação simultânea de preferências. A chave de idempotência enviada é o UUID do pedido. A aplicação aceita apenas endereços do sandbox brasileiro.
3. O retorno do navegador não confirma nada. A função `payment-event` valida a assinatura HMAC SHA-256 do identificador do pagamento, identificador da requisição e timestamp, com tolerância de cinco minutos. Consulta o pagamento diretamente no provedor e exige ambiente de teste, vendedor esperado, moeda BRL e valor em centavos. O banco confere titular, referência e total novamente.
4. O banco vincula uma tentativa a um único pedido, ignora reenvios e eventos antigos e limita aprovações a uma por comprador. Em processamento, o link para nova tentativa fica oculto. Recusas permitem retomar a mesma preferência. Mediação ou estorno parcial suspendem o acesso até a análise. Reembolso integral e contestação com devolução são finais para o pedido.
5. `public.has_lifetime_access()` e `shop('status').entitled` consideram somente o pedido aprovado do usuário da sessão, com a tentativa correspondente confirmada. Nunca autorizar recursos pelo navegador ou por campos do documento de estudos. A consulta não implementa uma barreira de acesso geral. Para uso comercial, separar registros de sandbox e produção, aplicar a autorização nas políticas e RPCs dos recursos pagos e testar contas antigas antes de impor restrições. Login, pedido, suporte e recuperação devem continuar disponíveis.

## Validação local sem acesso externo

Use Node 24 com as dependências já instaladas e rode `node checkout.mjs` e `node database.mjs` na raiz. O primeiro usa Web Crypto e PGlite com dados sintéticos e executa o rollback e a reaplicação. O segundo verifica a integração com as demais migrações. Nenhum deles chama o provedor. O teste de concorrência com duas transações reais está em `supabase/ops/test-local.sh` e requer a pilha local descartável conforme [o guia](CONFIGURAR-VESTLY.md).

## Roteiro de sandbox pendente

- Separar a homologação do banco atual, com contas descartáveis, apenas dados sintéticos e uma origem HTTPS própria. Não importar pedidos de outro ambiente. Conferir ausência de múltiplas aprovações por comprador antes de aplicar a migração `20261201001100_checkout.sql`. Em caso de divergência, parar para conciliar. Nunca apagar duplicatas para forçar uma migração.
- Configurar por cofre as variáveis do [guia operacional](CONFIGURAR-VESTLY.md). Conferir `APP_ORIGIN`, `APP_URL`, `MP_TEST_UID`, `MP_COLLECTOR_ID`, `MP_TEST_TOKEN` e `MP_WEBHOOK_SECRET`. Instalar a migração e ambas as funções no mesmo ciclo. Bloquear novas preferências durante a atualização. Configurar no painel de teste o evento Pagamentos para o endpoint HTTPS de `payment-event`. Apenas essa entrada de pagamento externa dispensa JWT, pois verifica a assinatura do provedor.
- Usar vendedor e comprador de teste diferentes e meios de pagamento oficiais de teste. Conferir preços com e sem cupom, limite esgotado, recusa, dois cliques em abas diferentes e retomada depois de falha de rede. Em pedido pendente, atualizar a consulta antes de tentar novamente. Nunca inserir dados de cartão reais.
- Validar notificação assinada, reenvio e atraso. Conferir que o retorno sozinho não libera acesso, que uma segunda conta não vê nem reutiliza o pedido e que a aprovação é única. Testar suspensão, devolução e reconciliação com o extrato de teste. No painel administrativo, avaliar separadamente as linhas de subtotal por divulgador, sem somá-las aos detalhes. Verificar que contas comuns não consultam o relatório nem alteram cupons.
- Registrar versão, horários, quantidades e resultados sem dados pessoais, tokens, assinaturas ou URLs de preferência. Não tratar a proteção contra reenvio como garantia de ausência de cobrança duplicada no provedor. Conferir no sandbox se o endpoint de preferências respeita a chave enviada e testar perda de resposta após a criação.

## Incidentes e retorno

Suspender novas preferências, manter o recebimento de eventos com monitoração e conciliar divergências antes de reabrir o serviço. Não liberar um cupom apenas por tempo decorrido. O prazo de 90 segundos só cobre a criação da preferência. Um pedido continua reservado até confirmação de encerramento pelo provedor. Respostas HTTP 409 exigem revisão do vínculo ou da ordem dos dados. Respostas 503 exigem verificar o provedor, a configuração e a fila de retentativas.

Para ensaiar a reversão, fazer cópia de segurança e usar um banco isolado. Após conciliar e pausar a ingestão, aplicar `supabase/rollback/20261201001100_checkout.sql` e restaurar as versões anteriores das funções e do cliente em conjunto. O script preserva pedidos, eventos e a tabela privada de tentativas. A versão antiga não deve receber vendas. Conferir as contagens, reaplicar em ambiente descartável e validar o replay antes de qualquer mudança externa. Não alterar manualmente o histórico de migrações do serviço remoto.

**Decisões ainda abertas.** Definir o escopo do acesso vitalício, tratamento de contas anteriores e compras repetidas, retenção fiscal e exclusão de conta, critérios de estorno, suporte e acesso offline. A migração 01200 bloqueia exclusão de contas com pedidos. Falta homologar a conferência periódica e decidir sobre a devolução do limite de cupom mediante expiração comprovada. Todos esses itens precisam de homologação antes da abertura comercial.

## Conferência de pagamentos de teste

A migração 01300 e o worker implementam uma verificação opcional. Ela vem desligada. Use apenas em homologação isolada, com a conta descartável de `MP_TEST_UID`, o vendedor de teste e o agendamento já configurado. Após validar o webhook e o acesso à pesquisa por referência, defina `MP_TEST_RECONCILE=enabled` no cofre do worker. Remova essa variável para suspender a verificação sem interromper notificações.

O worker seleciona um pedido por hora dessa conta, a partir de 15 minutos da criação. Pedidos nunca conferidos têm prioridade, seguidos pelos de verificação mais antiga. A pesquisa por referência externa consulta o Mercado Pago com credencial de teste. A comparação exige ambiente de teste, vendedor esperado, referência, BRL, valor, pagamento, estado e horário. O procedimento só registra a última conferência. Não aprova vendas, altera pedidos, devolve valores ou libera cupons.

Na conexão administrativa de homologação, use a consulta abaixo. Trate identificadores como internos.

```sql
select order_id, reason, started, finished
from vestly_private.payment_review
order by started;
```

- `missing` pode indicar preferência ainda sem pagamento. Confira o extrato antes de qualquer intervenção.
- `multiple` inclui novas tentativas após recusas. Revise todas as tentativas.
- `invalid` ou `different` exige comparar o extrato de teste e os eventos oficiais, inclusive reembolso parcial. Solicite reenvio do evento pelo provedor após investigar. Não ajuste o estado por SQL.
- `unavailable` indica falha de consulta. `interrupted` indica reserva sem conclusão após cinco minutos, inclusive se o pedido mudou durante a consulta. Verifique o worker e aguarde a próxima rodada.

Uma conferência posterior com correspondência retira a pendência da fila. Para reverter, desligue a opção, aguarde as execuções terminarem e ensaie `supabase/rollback/20261201001300_reconciliation.sql` na base descartável. Os resultados privados são preservados. O teste local usa respostas simuladas e não comprova a compatibilidade do provedor externo.

## Controle de uso online • migração 01400

A tabela privada access_mode começa com a exigência de pagamento desligada. A verificação can_use_study_tools consulta has_lifetime_access para o titular autenticado quando o modo está ativo. A conferência usa pedido e tentativa aprovada com o mesmo horário. Não há prazo de expiração do acesso aprovado. Os controles ficam no servidor, inclusive nas gravações diretas do documento. O cliente mostra o pedido no primeiro acesso sem autorização e mantém o rascunho se a permissão mudar durante uma edição.

O modo protegido exige autorização para inserir ou atualizar estudos, iniciar e retomar o cronômetro e usar salas. Continuam disponíveis leitura, exportação, gestão de conta, consulta de pedidos, pausa e descarte de sessão e administração básica da participação nas salas. O modo local, cópias privadas e notificações não integram a restrição. Definir a transição das contas anteriores antes de ativar a exigência global. Sem essa decisão, contas sem compra perderiam a gravação online.

O teste supabase/ops/test-access.sql ativa a exigência apenas em uma transação descartável e reverte ao final. Usar em banco isolado. A reversão 01400 deve preceder a das salas e exige que o modo esteja desligado. Executar o arquivo em transação única com parada no primeiro erro. Não executar em produção sem homologação, backups e autorização.
