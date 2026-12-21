Base 9093033, main limpa. Sem PR aberto na inspeção. feat/sugestoes-izadora tem um commit independente (relatórios, transferências e cartões), sem merge. Node 24, npm ci com cache gravável, check, testes e build de referência passaram. Documento único com controle otimista e timer local. Pages publica main. Nenhuma mudança remota de banco autorizada.
1. Mapa, cálculo, filtros e reforço. Teste sintético mapa.mjs em Chromium a 320, 390, 430 e 1340 px passou.
2. RPC study e timer local. node database.mjs passou com PostgreSQL simulado, duas chamadas de início e fim, intervalos de 20 e 15. Falta rede real.
3. Praticar em Histórico e Dificuldades, detalhamento e rascunho. Testes de reenvio e saldo de erros.
4. Rotina, bloqueios, prévia, replanejamento e desfazer imediato. Casos de janela de 30 e 8 min.
5. PDF por Edge com limites de teste e validação literal. Teste de contrato sintético, sem uso pago.
6. Salas via RPC e atualização a cada 20 segundos, ranking opcional. PGlite negou acesso após saída.
7. Inscrição e worker restrito a teste, sem disparos. Horário movido validado com relógio controlado.
8. Checkout exclusivo de teste e administração. PostgreSQL validou os centavos, recusa de valor alterado, reserva sequencial, confirmação repetida e reembolso.

## Validação e retomada

Branch codex/vestly-mapa-e-integracoes, PR em rascunho. Sem produção. Consulte o [guia de configuração](docs/CONFIGURAR-VESTLY.md). A última referência de execução bem-sucedida antes da revisão final é [Actions 50834885746](https://github.com/Jefferson-Luis22/Vestly/actions/runs/50834885746). Use os checks do SHA mais recente para decidir sobre revisão.

| Fase | Como reproduzir e o que foi testado | Pendências antes de publicar |
|---|---|---|
| 1 | Evolução → Mapa de Domínio. mapa.mjs em 320, 390, 430 e 1340 px, entrada por teclado, calendário, radar, linha, barra e reforço. test.mjs para limites, média ponderada, dados inválidos e períodos. | Agrupamento atual por nomes normalizados. Falta migração para IDs de assuntos, retenção integral de filtros ao sair da página, testes com leitores de tela e auditoria visual em aparelhos. |
| 2 | Cronograma → Começar. Relógio controlado, 20 + pausa de 10 + 15, 35 min e bloco concluído. database.mjs testa início e fim repetidos. | Testar reconexão real, múltiplas abas simultâneas e mudanças de fuso. O cliente retém uma ação pendente por conta e o servidor marca a hora do recebimento. A pausa offline pode incluir tempo anterior à reconexão. |
| 3 | Histórico → Praticar e detalhar erros. Uma tentativa, revisão e cartão sem duplicação por reenvio. Fluxo de 8/20 mais 7/10 resulta em 15/30. Fila preservada sem janela. | Revisar cartões e anotações derivados após excluir ou retificar um lançamento. A revisão geral é atualizada, mas cartões detalhados podem permanecer. Falta edição completa de questões próprias. |
| 4 | Cronograma → rotina, prévia, encaixe opcional e replanejamento. test.mjs cobre capacidade e desfazer com histórico posterior. | Janelas de vigília e teto comuns aos dias. Faltam exceções por ocorrência, sugestão por padrões repetidos, seleção granular de janelas, edição direta da prévia, gestão completa de rascunhos e validação de todos os cenários de replanejamento. |
| 5 | Cronograma → Tenho um PDF ou Sugerir ordem por IA. Contratos de validação literal e permutação com texto sintético e deno check. | Sem homologação do parser no Edge ou API paga. A lista é reaproveitada, datas e cargas extraídas precisam de conferência e entrada manual na rotina. Sem OCR. |
| 6 | Concentração → Minhas salas. Duas salas com fonte de intervalos privada, acesso negado após saída. Atualização a cada 20 segundos nessa tela, expira em 70 segundos. | Testar presença em segundo plano, reconexão e administração com dispositivos reais. A presença depende de manter a tela aberta. Sem foto compartilhada. |
| 7 | Cronograma → Lembretes do dia. Vencimento às 16h50 após mover o bloco, cache offline, ciclo do job em Supabase local do CI. | Web Push limitado ao UUID de teste. Sem envio físico. Ações da notificação abrem o dia para confirmação. Falta homologar expiração, recusa, troca de usuário, entrega em segundo plano, retentativas e processamento para várias contas. |
| 8 | Perfil → Acesso vitalício. Banco valida preço, cupom até 15%, disputa concorrente real no Postgres descartável, evento repetido, acesso de admin e reembolso. | Mercado Pago e webhook sem homologação externa. Faltam conciliação periódica, liberação de reservas após expiração comprovada, tratamento completo dos estados e interface comercial definitiva. O app mantém contas antigas abertas. Não existe bloqueio comercial geral. |

## Próximos passos técnicos

1. Trabalhar em homologação sem dados reais. Confirmar URLs, teste de recuperação de senha, duas contas, cache de versão anterior, importação, saída e exclusão. Repetir os comandos do guia após cada ajuste.
2. Priorizar reconciliação de estudos offline, revisão dos vínculos ao corrigir tentativas e exceções do calendário. Não normalizar uma segunda cópia do histórico para produzir gráficos.
3. Homologar integrações exclusivamente com autorização. O worker atual envia lembretes para teste e não faz conciliação financeira. Não enviar PDFs reais nem habilitar faturamento sem consentimento.
4. Definir com o responsável as regras comerciais, privacidade e retenção. Completar os estados do pedido e a autorização paga no servidor antes de considerar qualquer venda. Concluir os testes de dispositivo e de restauração antes de liberar o Pages.
