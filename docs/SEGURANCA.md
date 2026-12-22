# Segurança dos dados do Vestly

## Escopo da revisão

A revisão usa o código das migrações e um PostgreSQL descartável em memória. Os papéis, os usuários e as funções do Auth e do Storage são substitutos locais. A validação do serviço hospedado depende de um ambiente isolado autorizado e continua pendente.

| Fronteira | Regra verificada ou exigida |
|---|---|
| Documento de estudos | `public.vestly` tem RLS por `auth.uid()`. Anônimos não acessam a tabela. O aplicativo filtra por proprietário e versão. A migração 00900 impede mudar o titular, exige versão inicial 1 e incremento unitário, objeto JSON e lista `rows`. A condição de versão do cliente continua necessária para identificar edições desatualizadas. |
| Backup | O bucket privado `vestly-backups` aceita uma cópia JSON de até 5 MiB no caminho do próprio UUID. Políticas restritivas protegem esse bucket mesmo quando coexistem políticas permissivas de outros aplicativos. Confirmar que RLS está ativa em `storage.objects` no destino. |
| Cronômetro, cota e aparelhos | O esquema `vestly_private` não dá uso a clientes. As tabelas de sessões, intervalos, consumo, dispositivos e entregas passam a ter RLS sem políticas de acesso direto. As RPCs são executadas pelo proprietário em caminho de busca vazio e devem manter nomes de tabelas qualificados. |
| Push | A inscrição exige endpoint permitido e formato das chaves de uma assinatura Web Push, respeita o limite de 20 dispositivos usado pelo worker e recusa registrar um endpoint de outro titular. O resultado de cada tentativa é aplicado ao dispositivo do titular indicado. A autorização do aparelho e a entrega física precisam de teste separado. |
| RPCs públicas | Até 00900, o papel autenticado executa `study`, `rooms`, `device`, `shop` e `remove_vestly_account`. O navegador não recebe permissão para `dispatch`, `take_quota` ou `payment`. O código de servidor deve conferir a identidade antes de invocar operações privilegiadas. Mantenha a chave de serviço apenas no servidor. |
| Exclusão | A migração 01200 exige senha em `amr` e emissão recente do token em até cinco minutos. Confere o titular sob bloqueio e impede exclusão de contas com pedidos até haver procedimento de retenção e atendimento aprovado. A chave estrangeira também impede apagar o histórico em cascata. |

## Testes reproduzíveis

Na raiz, com Node 24 e dependências instaladas por `npm ci`, execute em sessões independentes ou em sequência.

```bash
node --test security.mjs
node database.mjs
LEGACY=1 node database.mjs
```

O primeiro comando executa a cadeia até 00900 para testar permissões, comportamento dos documentos, cronômetro, Storage, fila, exclusão e reversão. Os dois seguintes aplicam todas as migrações disponíveis a bancos novos e a uma base sintética no formato anterior. A disputa entre gravações em memória é reproduzida por uma segunda gravação com a versão antiga. Repita o cenário simultâneo em duas conexões da pilha de homologação.

## Homologação e recuperação

1. Use uma instância local da CLI ou um projeto descartável criado para homologação. Não reutilize o projeto atual, tokens, cópias de clientes, webhooks, SMTP ou endereços de produção. Siga [o guia operacional](CONFIGURAR-VESTLY.md). Mantenha bloqueados envios, pagamentos e jobs com custo.
2. Inspecione a saída de `supabase/ops/check.sql` em modo de leitura. Verifique proprietários das funções, RLS do Storage, políticas de outros aplicativos e as permissões diretas e herdadas. Verifique se os documentos legados têm formato aceito pelas novas gravações. Qualquer divergência exige revisão antes de aplicar.
3. Prepare duas contas de teste e uma sessão anônima. Confirme e-mail via caixa local. Verifique com o cliente normal a gravação e leitura da própria cópia, a ausência de dados cruzados, a troca de sessão, a expiração e a recuperação de senha. Use dois dispositivos para verificar conflitos de versão, descarte de sessões e desconexão dos avisos. Registre resultados sem identificadores nem segredos.
4. Antes de reverter, interrompa novas gravações, preserve o estado e teste a restauração em uma instância descartável. Reveja as alterações posteriores em ordem inversa. [A reversão de 00900](../supabase/rollback/20261201000900_isolation.sql) destina-se exclusivamente ao estado anterior conhecido das migrações oficiais e retira proteções. Verifique especialmente se políticas de outros aplicativos abririam as cópias e se as tabelas privadas já tinham RLS antes. Havendo diferenças, suspenda a reversão. Uma reversão também restaura o defeito conhecido da consulta de reserva de envios em `dispatch`. Mantenha o worker desligado até corrigir e testar a fila.
5. Na instância descartável, execute o SQL revisado em uma transação única, valide as permissões e confira a preservação das versões e das contagens. Em ambiente compartilhado, registre a correção como nova migração versionada. A execução avulsa de um arquivo de rollback não atualiza o histórico da CLI. Nunca apague o histórico para forçar a reaplicação.

## Exclusão e recuperação da cópia privada

A interface fixa o token do titular e reserva 30 segundos para concluir a operação. Se a RPC de verificação ainda estiver ausente (PGRST202), a base antiga mantém a verificação de emissão. A proteção efetiva no servidor depende de 01200. Mantenha vendas desativadas. O app lê a cópia em memória antes de removê-la e tenta restaurá-la sem sobrescrever arquivos se a exclusão falhar. Storage e banco operam separadamente. Falhas de rede ainda podem exigir reconciliação manual. A reversão de 01200 restaura a exclusão em cascata e deve ser ensaiada apenas em ambiente descartável sem pedidos reais.
