# Configurar o Vestly com segurança

## Já uso o Supabase do Vestly

1. **Não execute os SQL antigos.** Abra o projeto correto no painel do Supabase. Em Project Settings → General, copie o Project ID (ref de 20 caracteres). Compare com a URL que o Pages usa. O diagnóstico desta branch ainda não teve acesso ao seu projeto remoto.
2. **Somente leitura.** Abra SQL Editor → New query. Cole o conteúdo integral de [check.sql](../supabase/ops/check.sql) e clique em Run. Ele executa numa transação somente de leitura e consulta catálogo, permissões, bucket e extensões. Não envie os resultados publicamente. Caso o editor oculte os avisos, use psql como descrito abaixo. Em um projeto antigo, confira também Database → Migrations ou a saída de supabase migration list.
3. **Interprete antes de aplicar.** “Base completa e compatível” permite ensaiar a sequência em uma cópia. “Vazio” só é esperado em projeto novo. “Instalação parcial” pede comparação dos objetos presentes com 20261201000100_base.sql. Se faltar apenas o bucket, por exemplo, isole a criação dele e da política em uma migração corretiva revisada para esse destino. “Divergência” exige comparar as definições e criar um ajuste incremental antes de repetir o diagnóstico. Revise políticas adicionais em storage.objects, pois permissões permissivas podem se somar. O diagnóstico automático não prova a ausência de qualquer política conflitante.
4. **Faça cópias separadas.** Em Database → Backups confira a data e a possibilidade de restauração ou faça dump protegido. Guarde também os objetos do Storage, inclusive o bucket privado vestly-backups, com seus caminhos e permissões. Um dump SQL não contém os arquivos. Ensaie restaurar em outro projeto e compare quantidades de contas, versões dos documentos, totais, arquivos e isolamento. Não copie dados de alunos para ambientes de teste sem autorização e proteção adequadas.
5. **Use primeiro homologação.** Prepare um destino distinto de produção, com contas fictícias. Se não tiver um segundo projeto, use a stack local ou os testes do PR e pare antes de aplicar. Nenhum serviço externo é necessário para o mapa. Não habilite vendas ou disparos públicos enquanto houver pendências em [PROGRESSO.md](../PROGRESSO.md).

## Projeto novo

No Dashboard, escolha New project, selecione organização e região e guarde a senha forte do banco em um cofre. Confira os custos antes de criar. Use um projeto de teste. O diagnóstico deve indicar Vazio. A sequência abaixo cria a base, sem rodar setup.sql ou storage.sql em separado. Todas as instalações usam a mesma pasta de migrações. Não use migration repair nem db reset no remoto.

## Testes e prévia

Use Node 24, Docker, psql e a CLI oficial 2.122.1. O Actions instala a CLI. Para uso local, instale-a no projeto de trabalho sem alterar o lockfile e use o binário da pasta local. A versão pode ser verificada com supabase --version.

**Modifica só o computador local** ao instalar, compilar e criar contêineres. Execute na raiz do clone desta branch.

```sh
npm ci
npm run check
npm test
node database.mjs
LEGACY=1 node database.mjs
npm run build
npm install --prefix ../vestly-cli supabase@2.122.1
export PATH="$PWD/../vestly-cli/node_modules/.bin:$PATH"
supabase --version
supabase start
supabase db push --local --dry-run
psql postgresql://postgres:postgres@127.0.0.1:54322/postgres -X -v ON_ERROR_STOP=1 -f supabase/ops/check.sql
supabase stop
```

O endereço acima existe apenas na instalação local padrão da CLI. O teste PGlite usa dois usuários e autenticação simulada. O job banco do PR aplica as migrações em um Supabase descartável e testa as rotinas. A prévia isolada mostra apenas migrações pendentes. Para abrir o PWA sem credenciais use npm run dev. Para validar o build completo, rode em terminais separados:

```sh
python3 -m http.server 4197 -d dist --bind 127.0.0.1
```
```sh
APP_URL=http://127.0.0.1:4197 node mapa.mjs
node verify.mjs http://127.0.0.1:4197
node offline.mjs http://127.0.0.1:4197
```

Veja [README](../README.md) para as duas contas interceptadas. Descarte a compilação de simulação. O CI gera o Pages em uma instalação separada.

## Configuração única no GitHub

Abra Settings → Environments. Crie staging e production, restrinja ambos à main e exija revisão humana, sem autoaprovação quando disponível. Em cada um, use Environment variables e Environment secrets. Nunca cadastre credenciais reais em PRs. Quando o plano do GitHub não oferecer proteção, limite quem pode executar e editar workflows e mantenha o SHA e o usuário de aprovação obrigatórios.

| Campo | Onde obter e como conferir |
|---|---|
| PROJECT_REF | Variável do ambiente. Project Settings → General. A prévia exige a mesma referência digitada. |
| POOL_HOST | Variável do ambiente. Supabase → Connect → Session pooler. Copie só o host como aws-0-regiao.pooler.supabase.com, porta 5432, usuário postgres.REF. O script rejeita outro formato. |
| SUPABASE_ACCESS_TOKEN | Secret do ambiente. Perfil Supabase → Access Tokens. Use um responsável com o menor acesso possível ao destino. Sem ele a CLI não vincula o projeto. |
| SUPABASE_DB_PASSWORD | Secret do ambiente. Senha do banco guardada na criação. Não é a senha da conta do app. Sem ela o psql não autentica. |
| DEPLOY_OWNER | Variável do ambiente. Login GitHub exato do responsável pela execução manual. |
| APPROVED_COMMIT | Variável do ambiente. SHA completo de main já revisado. Deixe vazio até aprovação, limpe após a aplicação. |
| INSTALL_JOBS | Variável do ambiente. Deixe vazia. Só use yes após configurar Vault, conferir o worker e autorizar um teste. |

Em Settings → Secrets and variables → Actions → Variables do repositório, confira os valores públicos usados pelo Pages. Não substitua as chaves existentes pelas de homologação.

| Variável pública | Fonte e efeito |
|---|---|
| VITE_SUPABASE_URL | Supabase → Connect → Project URL, por exemplo https://REF.supabase.co. |
| VITE_SUPABASE_PUBLISHABLE_KEY | Project Settings → API Keys → Publishable. Começa por sb_publishable_. A falta de uma dessas duas variáveis interrompe o Pages. |
| VITE_VAPID_PUBLIC | Chave pública Web Push. Sem ela permanece o cronograma no app. |
| BACKEND_READY_SHA | Deixe vazia. Após aprovação do backend e teste do mesmo SHA em homologação, cadastre o SHA integral de main para liberar a execução manual do Pages. |

Toda variável VITE_ entra no bundle. Nunca use uma chave secreta ou service_role ali. Para teste local copie .env.example para .env.local, já ignorado. Use apenas valores públicos do projeto de testes.

## Diagnóstico remoto e aplicação controlada

O GitHub exibe workflows manuais depois que chegarem à branch padrão. Revise o PR antes disso. Enquanto houver somente a branch de trabalho, para uma prévia autorizada use o terminal com PROJECT_REF, POOL_HOST e os dois segredos da CLI injetados por um cofre. Não salve segredos no histórico do shell.

**Leitura do destino** com vínculo gravado apenas no clone local. Confira a referência independentemente na tela do Supabase e troque o exemplo pelo ID real.

```sh
bash supabase/ops/preview.sh REFERENCIA_CONFERIDA preview
```

Em Actions → Backend revisado → Run workflow, selecione main, staging, preview, project e o commit completo. Confira a lista local e remota. Suspenda se houver versões desconhecidas, objetos parciais ou divergências. A primeira migração reconhece a instalação manual validada sem recriar o documento. A CLI registra apenas migrações concluídas. Se uma execução falhar, examine o log, confirme o histórico e repita a prévia antes de tentar novamente.

**Modifica o ambiente escolhido.** Depois do ensaio e de verificar a restauração das cópias, preencha DEPLOY_OWNER e APPROVED_COMMIT. Repita com apply e informe em backup a referência da cópia restaurável, sem credenciais. O workflow confere ator, SHA, destino e presença da referência. A restauração tem de ser conferida por pessoa responsável. Após os testes e a prévia, ele aplica as migrações, publica as quatro Edge Functions, confere a base e as assinaturas RPC e, se autorizado, instala o job. Não há deploy por push da branch de trabalho. A produção deve continuar bloqueada até nova revisão.

| Sequência oficial | Autoridade e verificação |
|---|---|
| 20261201000100_base.sql | public.vestly com owner, version e payload, RLS, exclusão e bucket de cópias JSON até 5 MB em UID/copia.json. |
| 20261201000200_timer.sql | study, sessão exclusiva e intervalos privados. O fim grava uma vez no documento da conta. |
| 20261201000500_limits.sql | Contadores diários no servidor. |
| 20261201000600_rooms.sql | Salas e permissões. O ranking lê apenas intervalos do servidor e usa horário de São Paulo. |
| 20261201000700_push.sql | Inscrições e reservas de entrega. |
| 20261201000800_shop.sql | Administradores, cupons, pedidos e eventos de teste. |

O histórico permanece no documento. Não existe uma segunda carga de sessões antigas. Intervalos de ranking, administração e pedidos são privados e independentes de importação. O esquema vestly_private não deve ser adicionado à lista de schemas expostos pela API. Não aplique os arquivos SQL legados da raiz ou de supabase novamente.

## Login e recuperação

Em Authentication → Providers → Email, verifique se o cadastro de novos usuários e o provedor por e-mail estão habilitados. Mantenha a confirmação de e-mail e a senha mínima de oito caracteres. No projeto oficial, verifique o destino https://vestly-teste.vercel.app/ em URL Configuration → Site URL e Redirect URLs. A rota /piloto/ usa armazenamento local e não processa confirmações de cadastro. Autorize localhost somente no projeto de teste.

Para investigar um erro de cadastro, correlacione o horário da tentativa com Authentication → Logs. Registre somente horário, operação, status e código técnico. Não copie endereços, senhas, links, cabeçalhos ou tokens.

- `email_address_not_authorized` indica restrição do serviço de envio. O [SMTP padrão do Supabase](https://supabase.com/docs/guides/auth/auth-smtp) limita os destinatários. Para usuários externos, configure um remetente autorizado em Authentication → Emails → SMTP com credenciais exclusivamente no painel. Confira domínio, SPF e DKIM. Não adicione estudantes como membros da equipe.
- `over_email_send_rate_limit` ou HTTP 429 exige aguardar a janela de envio e conferir os limites do projeto e do provedor. Evite novas solicitações repetidas.
- `Error sending confirmation email` exige verificar o retorno do provedor, o remetente e a configuração SMTP. Uma resposta HTTP 500 também pode ter outras causas. Confira o erro do servidor antes de alterar qualquer configuração.
- `email_not_confirmed` permite solicitar o reenvio em Entrar → Reenviar confirmação. A pessoa confere o endereço e envia uma única solicitação. O formulário não envia a senha nessa operação.

Teste cadastro, reenvio, confirmação, saída, entrada e recuperação com uma caixa autorizada. Os testes do navegador interceptam o tráfego e não comprovam a entrega externa.

## Funções e serviços externos

No projeto de homologação abra Edge Functions → Secrets. Confira os nomes existentes antes de adicionar. Não cole valores no chat, não publique arquivos e não duplique as variáveis de sistema SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY que o runtime fornece. As funções extract e checkout exigem JWT e conferem a conta. O worker e payment-event usam autenticação própria. Confira a compatibilidade do verificador JWT da sua configuração antes de testar.

| Nomes exatos | Fonte, uso e verificação |
|---|---|
| APP_ORIGIN | Origem do frontend sem caminho e sem barra final, por exemplo https://jefferson-luis22.github.io. Em homologação use origem exclusiva. A origem inclui a porta em localhost. Sem coincidência, o servidor recusa a chamada. |
| APP_URL | URL completa com o caminho e barra final do app de teste. Deve ter a origem anterior. Destino de retorno do checkout. |
| AI_TEST_UID, OPENAI_API_KEY | UUID autorizado de Authentication → Users e chave de projeto da OpenAI. Autorize custo antes. O adaptador extract usa gpt-4.1-mini e texto em memória, até 3 extrações de PDF e 3 sugestões de ordem por dia na conta liberada. Para uma sugestão sem PDF, insira duas linhas no formulário e use Sugerir ordem por IA. O retorno só pode permutar as linhas. Sem segredo, use entrada manual. Teste com PDF sintético sem dados pessoais. |
| MP_TEST_UID, MP_TEST_TOKEN, MP_COLLECTOR_ID, MP_WEBHOOK_SECRET | UUID interno de teste, Access Token TEST- do Mercado Pago, ID da conta vendedora de teste e assinatura secreta do webhook. Sem esses dados, checkout e confirmação ficam bloqueados. |
| PUSH_TEST_UID, VAPID_PUBLIC, VAPID_PRIVATE, VAPID_CONTACT | UUID de teste exclusivo, par Web Push e contato mailto: válido. A pública deve coincidir com VITE_VAPID_PUBLIC. Só inscreva dispositivos autorizados nessa conta. |
| JOB_SECRET | Valor aleatório de pelo menos 32 bytes em cofre, idêntico ao vestly_job do Vault. Sem ele não há acionamento autorizado. |

**Web Push.** Gere o par uma única vez em terminal privado com npx web-push@3.6.7 generate-vapid-keys. Não cole a saída em logs. Em Cronograma → Lembretes do dia, salve os horários e fuso. Só então permita avisos no aparelho de teste. No iPhone compatível instale na Tela de Início. Verifique recusa, fechamento, reabertura, adiamento e troca de conta. A entrega depende de rede, suporte e sistema operacional.

**Mercado Pago.** Em Developers → Suas integrações → Webhooks, use modo de teste, evento Pagamentos e https://REF.supabase.co/functions/v1/payment-event. Configure o segredo da assinatura no Supabase. Use comprador e vendedor de teste distintos e somente cartões de teste oficiais. Em Perfil → Acesso vitalício teste Aplicar, Remover, preço cheio e desconto. O retorno não libera acesso. Consulte o pedido e confirme o evento. O adaptador recusa tokens de produção. Não aceite vendas até implementar e homologar as pendências comerciais.

## Vault, Cron e monitoramento

Em Database → Extensions confirme pg_cron, pg_net e supabase_vault. Em Vault → Add secret grave vestly_url com a URL HTTPS do próprio Supabase sem barra final e vestly_job com o mesmo JOB_SECRET da função. Confira o destino antes de ativar. Instale somente em homologação autorizada. O único job vestly-worker executa por minuto, compara a agenda atual com o fuso da conta de teste, reserva entregas por dispositivo e remove inscrições 404 ou 410. O arquivo PDF fica em memória, sem bucket temporário.

Use psql com PGHOST, PGUSER, PGDATABASE, PGPORT, PGSSLMODE e PGPASSWORD do destino confirmado, conforme preview.sh. Verifique credenciais e host independentemente. O primeiro comando apenas lista. Os seguintes alteram exclusivamente o job indicado. Execute só o comando necessário.

```sh
psql -X -v ON_ERROR_STOP=1 -v action=list -f supabase/ops/jobs.sql
psql -X -v ON_ERROR_STOP=1 -v action=validate -f supabase/ops/jobs.sql
psql -X -v ON_ERROR_STOP=1 -v action=install -f supabase/ops/jobs.sql
psql -X -v ON_ERROR_STOP=1 -v action=pause -f supabase/ops/jobs.sql
psql -X -v ON_ERROR_STOP=1 -v action=resume -f supabase/ops/jobs.sql
psql -X -v ON_ERROR_STOP=1 -v action=remove -f supabase/ops/jobs.sql
```

Confira Cron → Jobs e Edge Functions → worker → Logs. Sucesso no cron significa solicitação enfileirada, não confirmação de entrega. Monitore contagens sent e failed. Em incidente pause o job, retire PUSH_TEST_UID, AI_TEST_UID ou MP_TEST_UID conforme o serviço e preserve registros para conciliação. Não retire o webhook de pagamentos enquanto houver pedidos pendentes sem um procedimento de suporte.

## Administração e publicação

**Modifica permissões.** Confira a identidade do responsável por outro canal e o UUID em Authentication → Users. No SQL Editor do projeto certo use uma das instruções abaixo, substituindo o texto entre aspas pelo UUID conferido. A segunda revoga. A terceira mostra a auditoria. Não use UUID de exemplo e não publique os resultados.

```sql
select vestly_private.set_admin('UUID_CONFERIDO'::uuid,true);
select vestly_private.set_admin('UUID_CONFERIDO'::uuid,false);
select person,granted,actor,changed from vestly_private.admin_log order by changed desc;
```

Entre novamente no Perfil e consulte o pedido. O painel de cupons deve aparecer só para administrador. Teste uma segunda conta sem privilégios. O dono da sala não recebe papel comercial.

Antes de vender, formalize provedor, alcance do vitalício, custos de IA, contas anteriores, reembolsos, contestações, reserva e devolução de cupons, suporte, retenção fiscal, menores e exclusão. A versão de ensaio apaga pedidos associados ao excluir a conta e não está pronta para retenção comercial. A exclusão do dono encerra salas sem transferência. Confira remoção do backup e das inscrições com conta descartável. Revise o aviso de privacidade. Podem gerar cobrança o banco, tráfego, armazenamento, invocações, SMTP, CI, IA e pagamentos.

**Publicação eventual.** Após revisão, backend aprovado e homologado no mesmo SHA, configure Settings → Pages → GitHub Actions, libere BACKEND_READY_SHA e execute Vestly manualmente na main. Remova a autorização após uso. Teste instalação antiga, cache, convite, retorno do checkout, login e redirecionamento do push no endereço efetivo. O fluxo desta versão requer ação manual inclusive para ajustes visuais.

**Voltar atrás.** Pause os jobs e desligue as integrações em teste. Preserve os documentos e os intervalos. Faça um PR de reversão apenas do frontend, revise contra os dados atuais e republique pelo mesmo fluxo. Não reverta o controle de implantação nem apague tabelas. Clientes antigos podem rejeitar importações com campos novos. Não reimporte uma cópia antiga por cima de estudos recentes. Corrija o banco por migração posterior e restaure cópias de banco e objetos em ambiente isolado se houver perda. Compare versões e totais antes de qualquer recuperação no destino.
