# Salas privadas em homologação

## Alteração da base

A migração `20261201001000_room_invites.sql` depende das salas, cotas e sessões das migrações anteriores. Aplique primeiro no projeto separado de homologação e somente depois teste a interface nova. **A migração invalida todos os links antigos**. Não remove salas, participantes, sessões ou preferências. Os anfitriões devem enviar novos convites.

- Há um link válido por sala, por até 24 horas. É um convite para quem o possui, sem verificação da identidade do destinatário. Envie a uma pessoa por canal privado. A primeira entrada de um novo participante consome o link. Abrir a prévia não o consome.
- A entrada bloqueia a linha durante a transação. Revogar o convite, remover um participante e transferir a administração também substituem o código. Apenas o anfitrião recebe o código na listagem. Os links novos usam um fragmento para não enviar o código ao servidor de hospedagem. Não registre, publique ou compartilhe capturas de convites.
- A apresentação usa um apelido e um identificador aleatório por sala. Presença com cronômetro, disciplina e ranking começam desativados. Desligar a presença desliga a exibição da disciplina. O ranking soma apenas sessões concluídas e não descartadas a partir da adesão atual, limitado ao dia, semana ou mês de São Paulo.
- A tela consulta o servidor a cada 20 segundos enquanto visível e tenta atualizar ao recuperar rede, foco ou visibilidade. A presença expira após 70 segundos sem atualização. O contador é uma estimativa entre consultas e respeita o limite da sessão ou do segmento de duas horas. Apenas os intervalos confirmados pelo servidor contam para o ranking.
- Limites atuais por conta e dia no banco são 20 criações e 60 operações de prévia ou entrada. A exclusão da conta do anfitrião encerra as salas dele. Para preservá-las, transfira a administração antes de excluir a conta.

## Repetir a validação

Na raiz, com Node 24 e `npm ci`, use `node rooms.mjs` para exercitar a RPC em PostgreSQL PGlite com três identidades fictícias, inclusive a reversão e a reaplicação da migração. Acrescente `--browser` para testar a tela isolada em dois contextos Chromium. O transporte e a autenticação são locais no teste. A autorização e os dados passam pelas funções SQL. Não há conexão com o Supabase real.

Antes da liberação, teste em dois aparelhos físicos com contas descartáveis e um terceiro convidado. Confira consentimento, privacidade entre salas, entrada concorrente pelo mesmo link, expiração, reconexão após suspensão do aparelho, cronômetros simultâneos e fechamento de período do ranking. Use um projeto de homologação sem dados de clientes.

## Reversão

Em homologação, interrompa novas entradas e preserve um backup antes de usar o arquivo `supabase/rollback/20261201001000_room_invites.sql` em uma transação com cliente configurado para parar no primeiro erro. O arquivo restaura a RPC anterior, com links reutilizáveis e novos códigos. Não restaure links compartilhados anteriormente. Reverta a interface para a versão correspondente e confira participação, controle do anfitrião e histórico. A reversão manual não altera o histórico da CLI. Registre a reconciliação em uma migração posterior antes de retomar o fluxo normal.
