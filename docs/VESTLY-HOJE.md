# Vestly Hoje

A tela inicial lê o documento já carregado da conta. O modo local continua armazenado no perfil do navegador. O modo online usa a mesma versão do documento, com controle de concorrência no Supabase. Não há outro calendário nem serviço de recomendação.

## Como a missão é calculada

1. O dia é o do dispositivo. A fila começa com as revisões e os cartões vencidos ou de hoje. Um erro sem enunciado gera uma indicação de conteúdo. Uma questão cadastrada tem enunciado e gabarito. Só essas questões recebem campo de resposta. Os itens vinculados à mesma origem são agrupados quando já estão no prazo.
2. A regra prioriza o horário reservado na agenda, depois atraso e necessidade de reforço. Na pontuação entram a avaliação anterior, dificuldades abertas, erros e acertos dos últimos 30 dias pelo mesmo agrupamento do mapa, a dificuldade indicada no perfil e a proximidade de uma prova. Na semana de prova aumenta o peso de temas abaixo de 60% de acerto. A proximidade da prova não prova que um tema cairá nela. O desempate usa o identificador do item.
3. Sem revisão vinculada, uma dificuldade ou conteúdo com erros pode entrar como revisão de conteúdo. A primeira avaliação cria sua revisão espaçada. Não se antecipa uma revisão cadastrada para o futuro. O modo de questão usa a comparação de texto do Praticar. Uma resposta errada recebe avaliação zero. A próxima data usa a função compartilhada de repetição espaçada.
4. A missão sugere até oito atividades de revisão. A estimativa é um minuto por cartão e três por questão ou conteúdo. O padrão é até 15 minutos, limitado pela média diária da meta semanal quando preenchida. A disponibilidade e as janelas da rotina reduzem o volume. Um bloco vinculado já tem tempo reservado. Estimativas não acrescentam minutos ao histórico.
5. Ajustes de limite e itens adiados valem pelo dia e ficam no documento. Adiar retira o item da seleção diária sem deslocar seu vencimento. Amanhã ele pode voltar conforme a prioridade e a disponibilidade. A pausa diária não apaga compromissos. Para redistribuir horários use a prévia do Cronograma. O progresso considera os blocos do dia e a missão atual, contando uma revisão e seu bloco vinculado uma vez. Pode mudar ao replanejar ou alterar o limite.
6. O resumo conta o tempo registrado, questões e avaliações reais. A conclusão de uma questão e de seu cartão associado na mesma ação gera uma avaliação única. O histórico dessa avaliação também referencia o cartão, que entra no total de cartões revisados. A prévia agrupa o par e o bloco vinculado. O fechamento é consultivo. A prévia de amanhã mostra até três itens que já têm data.

Se dois aparelhos editarem a mesma versão, a gravação antiga é recusada. Confira o aviso e o estado atualizado antes de repetir. A instalação offline depende de uma primeira carga online. O modo online exige conexão para salvar e não promete envio posterior da revisão.

## Presença

A consulta de salas exige sessão e usa as RPCs de participação. A tela mostra até três pessoas nas três primeiras salas, exclui o próprio estudante e exige estado de estudo ativo com tempo restante. Só a disciplina retornada pela RPC pode aparecer. A lista é transitória, atualizada a cada 30 segundos, ao recuperar a conexão ou ao voltar à página. Nenhum convite, apelido ou matéria entra nos indicadores. A informação pode ficar defasada entre consultas. Validar suspensão e retomada em aparelhos físicos.

## Piloto de sete dias

Usar uma homologação independente, sem dados de clientes. Obter consentimento e validar os textos legais antes de convidar estudantes. Para cada cenário, anotar apenas sucesso, duração e tipo de problema. Não coletar respostas, e-mails, apelidos ou capturas com informação pessoal.

| Momento | Verificação |
| --- | --- |
| Entrada | Sem ajuda, identificar uma prioridade, explicar o motivo e iniciar em menos de 30 segundos. Repetir com uma conta vazia e outra com histórico. |
| D+1 | Conferir retorno, vencimentos, cartão e questão com origem comum. |
| D+2 | Alterar disponibilidade, adiar e confirmar que a agenda ficou intacta. |
| D+3 | Testar descanso, replanejamento e desfazer. |
| D+4 | Testar duas sessões, conflito de versão, logout e outra conta no mesmo aparelho. |
| D+5 | Autorizar e revogar presença em sala privada, comparar com outro aparelho. |
| D+6 | Revisar offline no modo local. Conferir o resumo do dia e a virada da data. |
| D+7 | Verificar retorno em sete dias, facilidade de uso, erros e decisão sobre nova rodada. |

O painel opcional em Início guarda até 30 dias de uso no navegador por conta. A primeira data retida é a referência para D+1 e D+7. Percentuais podem ser calculados com os numeradores e denominadores exibidos. O tempo é medido da abertura da tela inicial ao primeiro início de revisão enquanto a tela está montada. A ausência de dados em outro aparelho não significa falta de uso. Desmarcar a opção apaga esses dados. Não há rastreamento externo. O painel não substitui a observação do tempo até iniciar uma atividade.

## Reversão

Suspender o piloto e voltar ao frontend anterior revisado na homologação. A central não cria tabelas. Preservar os documentos atuais, incluindo avaliações, versões e datas futuras. Clientes antigos não exibem as preferências diárias. Não sobrescrever registros recentes com uma cópia antiga. Para as migrações das demais fases, seguir os guias de segurança, salas e pagamentos. Ensaiar a restauração antes de qualquer uso comercial.
