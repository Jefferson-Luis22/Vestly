# Vestly Hoje e preparação comercial

**Recomendação de entrega** — revisar a branch e avançar para homologação isolada quando os acessos estiverem disponíveis. Manter as vendas desativadas. O piloto com estudantes e a homologação de pagamentos estão pendentes.

## Escopo da revisão

Comparar `codex/vestly-preparacao-comercial` com `codex/vestly-mapa-e-integracoes` a partir de `16e40c5`. A revisão integra a preparação do ambiente, o trabalho de autenticação e segurança, a experiência acadêmica, as salas, o checkout e a nova tela inicial. A ordem e os critérios de aceite estão no [roteiro](../ROADMAP.md).

- O [Vestly Hoje](VESTLY-HOJE.md) sugere a próxima ação, explica a escolha, permite ajustar ou adiar e registra uma avaliação por atividade. A fila e o resumo usam o documento acadêmico atual. Os indicadores do piloto são opcionais, locais e separados por conta.
- O cronograma preserva os vínculos durante o replanejamento. A avaliação anterior influencia o intervalo individual. Há importação com prévia e exportação de notas básicas do Anki em texto. Pacotes APKG e mídia não estão cobertos.
- A conta online usa controle de versão. O banco restringe documentos e cópias ao titular. Convites de sala passam a ter uso único e validade de até 24 horas. **A migração invalida convites antigos.**
- O fluxo financeiro de teste mantém o pagamento único de R$ 159,90 para acesso vitalício. A confirmação no servidor exige evento assinado e consulta de pagamento. A migração 01400 protege a gravação, o cronômetro e as salas em modo comercial. A exigência continua desligada.

## Evidências da rodada local

Usamos dados sintéticos. Os comandos de instalação e reprodução estão no [guia de ambiente](AMBIENTE.md) e no [fluxo de validação](../.github/workflows/validation.yml). Os resultados abaixo são da execução local. A [execução do GitHub Actions](https://github.com/Jefferson-Luis22/Vestly/actions/runs/51073164383) aprovou o commit `86d20e1` da PR #3. Consulte a execução correspondente para cada revisão posterior.

| Verificação | Resultado observado |
| --- | --- |
| Node.js 24.22.3, npm 11.19.1 | Instalação limpa com `npm ci`, árvore direta válida e `npm audit` com zero vulnerabilidades conhecidas |
| `npm run check`, `npm run build` | Tipos e build aprovados. O Vite avisou que o JavaScript principal tem 1,14 MB minificado, cerca de 345 kB com gzip. O CSS incorpora fontes e mede cerca de 491 kB com gzip após retirar os formatos redundantes das fontes KaTeX |
| `npm test` | 36 testes aprovados, nenhum ignorado, mais isolamento e exclusão em PostgreSQL local. Inclui 10 mil registros, virada do dia em dois fusos, históricos, prioridades, descanso, replanejamento e ausência de duplicidade |
| `hoje.browser.mjs`, `verify.mjs` | Sessão com questão, cartão e bloco vinculados, progresso, saída, retorno e adiamento. Navegação geral em 15 telas a 320, 390, 768 e 1280 px, com monitoramento de erros no console |
| `retrospectiva.browser.mjs` | PNG com dados fictícios em 320 e 390 px, comparação de períodos, filtros, privacidade, seleção do arquivo para envio simulado, disciplinas extensas e período vazio |
| `academic.mjs`, `mapa.mjs`, `offline.mjs` | Cronograma, questões, caderno, cartões, mapa e operação offline no modo local aprovados. A versão portátil abriu o perfil e a missão sem rede |
| `contas.mjs` | Auth simulado com interceptação das requisições. Cadastro, link expirado, troca de senha, duas contas em três contextos, conflito, logout e retorno no mesmo aparelho. Presença autorizada, ocultação offline e consentimento para indicadores por conta verificados |
| `local-auth.mjs` | Supabase CLI local com duas contas descartáveis, duas sessões de um titular, persistência da revisão após novo login e troca de senha, rejeição da senha anterior, rejeição de versão antiga, isolamento de cópias e salas, restauração da cópia após falha induzida na exclusão |
| `security.mjs`, `database.mjs` | Permissões, fila de notificações, isolamento e reversão aprovados em PGlite. Migrações aplicadas em bases sintéticas nova e legada |
| `rooms.mjs --browser` | Três identidades no SQL e dois contextos Chromium. Convites, revogação, pausa, privacidade, ranking, reconexão, remoção e reversão aprovados |
| `checkout.mjs` | Assinatura, reenvio, preço, cupom, isolamento, autorização, contestação, estorno, conferência periódica, fila de divergências e reversão aprovados com eventos simulados |
| Pilha Supabase local | Doze migrações aplicadas do zero em uma segunda instância local do Supabase com banco, Auth e Storage independentes. Disputa por cupom e ciclo dos agendamentos testados localmente |
| Funções e automação | Tipos das funções com Deno 2.5.6, sintaxe de `preview.sh` e validação de `validation.yml` com actionlint 1.7.9 aprovados |

Durante a regressão, o teste de navegação usava nomes antigos e a primeira medição a 320 px ocorreu antes do redimensionamento do gráfico. Os testes agora aguardam os elementos e o ajuste do gráfico, mantendo a verificação de largura. A confirmação de cadastro também deixava o fragmento vazio no endereço. O retorno foi corrigido e testado. O resumo passou a contar o cartão associado à revisão sem duplicar a missão, e a prévia reúne o par e o horário.

## Retrospectiva para mentoria

Em **Evolução → Visão geral**, selecione período e disciplina. **Exportar retrospectiva** gera a prévia no navegador. Confira a imagem e use **Baixar PNG** ou **Compartilhar imagem** em dispositivos compatíveis. Nenhum destinatário é selecionado automaticamente. O cartão simples continua disponível com indicadores selecionáveis. A exportação JSON preserva os detalhes.

A imagem inclui nomes de disciplinas, sem nome do perfil, e-mail ou anotações. As dez disciplinas com mais tempo aparecem individualmente e as demais são agrupadas. A taxa usa o total de acertos dividido pelas questões válidas. A variação em pontos percentuais exige dez questões em cada intervalo de mesma duração. Dias sem sessões registradas aparecem sem tempo. Acima de 31 dias as barras agrupam dias consecutivos.

## Limites e próximas validações

1. **Homologação externa.** O frontend oficial online do commit `86d20e1` foi confirmado em https://vestly-teste.vercel.app. As prévias da branch usam dados locais do navegador. Não promover uma demonstração local. Para validar alterações no servidor, preparar uma instância independente do Supabase. Verificar no destino o diagnóstico SQL, as políticas, a lista de URLs de retorno, o envio real de e-mail para caixa de teste e a restauração de banco e arquivos.
2. **Experiência.** Medir tempo de abertura em rede móvel, validar teclado e leitor de tela e executar o [piloto de sete dias](VESTLY-HOJE.md). O objetivo de iniciar uma atividade em menos de 30 segundos ainda não foi medido com usuários. Contextos do Chromium não cobrem a suspensão de aplicativos em celulares reais. O modo online precisa de conexão para confirmar gravações.
3. **Integrações.** Repetir testes físicos de sincronização, presença por consentimento e notificações. Validar exportações com aplicativos externos. IA e OCR externos ficaram fora desta rodada.
4. **Comercial.** Homologar vendedor e comprador de teste, preferência duplicada, notificações, conciliação e reembolsos no sandbox oficial. Definir migração de contas antigas, autorização dos recursos pagos, homologação da exclusão com a migração 01200, retenção fiscal, suporte e envio transacional. Aprovar página de venda e [minutas legais e de comunicação](TERMOS-E-COMUNICACAO.md). A validação local não autoriza vendas.

## Retorno seguro

Para interromper apenas o piloto, restaurar o frontend anterior compatível com as mesmas migrações e preservar os documentos mais recentes. Para alterações de banco, suspender gravações e entradas, preservar arquivos e eventos, ensaiar a restauração e comparar versões, permissões e saldos. Avaliar em ordem inversa as reversões de [exclusão](SEGURANCA.md), [checkout](PAGAMENTOS.md), [salas](SALAS.md) e [isolamento](SEGURANCA.md). A reversão de segurança retira proteções e exige análise individual. Não aplicar os scripts de reversão automaticamente em ambiente compartilhado.
