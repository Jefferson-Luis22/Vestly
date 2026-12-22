# Vestly Hoje e preparação comercial

**Recomendação de entrega** — revisar a branch e avançar para homologação isolada quando os acessos estiverem disponíveis. Manter as vendas desativadas. O piloto com estudantes e a homologação de pagamentos estão pendentes.

## Escopo da revisão

Comparar `codex/vestly-preparacao-comercial` com `codex/vestly-mapa-e-integracoes` a partir de `16e40c5`. A revisão integra a preparação do ambiente, o trabalho de autenticação e segurança, a experiência acadêmica, as salas, o checkout e a nova tela inicial. A ordem e os critérios de aceite estão no [roteiro](../ROADMAP.md).

- O [Vestly Hoje](VESTLY-HOJE.md) sugere a próxima ação, explica a escolha, permite ajustar ou adiar e registra uma avaliação por atividade. A fila e o resumo usam o documento acadêmico atual. Os indicadores do piloto são opcionais, locais e separados por conta.
- O cronograma preserva os vínculos durante o replanejamento. A avaliação anterior influencia o intervalo individual. Há importação com prévia e exportação de notas básicas do Anki em texto. Pacotes APKG e mídia não estão cobertos.
- A conta online usa controle de versão. O banco restringe documentos e cópias ao titular. Convites de sala passam a ter uso único e validade de até 24 horas. **A migração invalida convites antigos.**
- O fluxo financeiro de teste mantém o pagamento único de R$ 159,90 para acesso vitalício. A confirmação no servidor exige evento assinado e consulta de pagamento. A autorização por pedido ainda precisa ser aplicada aos recursos que forem definidos como pagos.

## Evidências da rodada local

Usamos dados sintéticos. Os comandos de instalação e reprodução estão no [guia de ambiente](AMBIENTE.md) e no [fluxo de validação](../.github/workflows/validation.yml). Os resultados abaixo são da execução local. O fluxo remoto do GitHub Actions ainda precisa executar na revisão.

| Verificação | Resultado observado |
| --- | --- |
| Node.js 24.22.3, npm 11.19.1 | Instalação limpa com `npm ci`, árvore direta válida e `npm audit` com zero vulnerabilidades conhecidas |
| `npm run check`, `npm run build` | Tipos e build aprovados. O Vite avisou que o JavaScript principal tem 1,14 MB minificado, cerca de 345 kB com gzip. O CSS incorpora fontes e mede cerca de 1,17 MB com gzip |
| `npm test` | 33 testes aprovados, nenhum ignorado, mais isolamento e exclusão em PostgreSQL local. Inclui 10 mil registros, virada do dia em dois fusos, históricos, prioridades, descanso, replanejamento e ausência de duplicidade |
| `hoje.browser.mjs`, `verify.mjs` | Sessão com questão, cartão e bloco vinculados, progresso, saída, retorno e adiamento. Navegação geral em 15 telas a 320, 390, 768 e 1280 px, com monitoramento de erros no console |
| `academic.mjs`, `mapa.mjs`, `offline.mjs` | Cronograma, questões, caderno, cartões, mapa e operação offline no modo local aprovados. A versão portátil abriu o perfil e a missão sem rede |
| `contas.mjs` | Auth simulado com interceptação das requisições. Cadastro, link expirado, troca de senha, duas contas em três contextos, conflito, logout e retorno no mesmo aparelho. Presença autorizada, ocultação offline e consentimento para indicadores por conta verificados |
| `local-auth.mjs` | Supabase CLI local com duas contas descartáveis, duas sessões de um titular, persistência da revisão após novo login e troca de senha, rejeição da senha anterior, rejeição de versão antiga, isolamento de cópias e salas |
| `security.mjs`, `database.mjs` | Permissões, fila de notificações, isolamento e reversão aprovados em PGlite. Migrações aplicadas em bases sintéticas nova e legada |
| `rooms.mjs --browser` | Três identidades no SQL e dois contextos Chromium. Convites, revogação, pausa, privacidade, ranking, reconexão, remoção e reversão aprovados |
| `checkout.mjs` | Assinatura, reenvio, preço, cupom, isolamento, autorização, contestação, estorno e reversão aprovados com eventos simulados |
| Pilha Supabase local | Nove migrações, diagnóstico SQL compatível e nenhuma pendência no ensaio da CLI. Disputa por cupom e ciclo dos agendamentos testados localmente |
| Funções e automação | Tipos das funções com Deno 2.5.6, sintaxe de `preview.sh` e validação de `validation.yml` com actionlint 1.7.9 aprovados |

Durante a regressão, o teste de navegação usava nomes antigos e a primeira medição a 320 px ocorreu antes do redimensionamento do gráfico. Os testes agora aguardam os elementos e o ajuste do gráfico, mantendo a verificação de largura. A confirmação de cadastro também deixava o fragmento vazio no endereço. O retorno foi corrigido e testado. O resumo passou a contar o cartão associado à revisão sem duplicar a missão, e a prévia reúne o par e o horário.

## Limites e próximas validações

1. **Homologação externa.** A API da Vercel confirmou a prévia local do commit `b0f50e9` como READY em `vestly-teste`. A consulta de projetos funciona, mas a listagem de equipes retornou 403. O projeto indicou Node 26.x e variáveis do Supabase apenas em produção. Conferir a versão efetiva do build e validar uma instância de homologação independente antes da liberação online. A prévia local não deve ser promovida. O destino previsto é https://vestly-teste.vercel.app. Não houve alteração em produção. Verificar no destino o diagnóstico SQL, as políticas, a lista de URLs de retorno, o envio real de e-mail para caixa de teste e a restauração de banco e arquivos.
2. **Experiência.** Medir tempo de abertura em rede móvel, validar teclado e leitor de tela e executar o [piloto de sete dias](VESTLY-HOJE.md). O objetivo de iniciar uma atividade em menos de 30 segundos ainda não foi medido com usuários. Contextos do Chromium não cobrem a suspensão de aplicativos em celulares reais. O modo online precisa de conexão para confirmar gravações.
3. **Integrações.** Repetir testes físicos de sincronização, presença por consentimento e notificações. Validar exportações com aplicativos externos. IA e OCR externos ficaram fora desta rodada.
4. **Comercial.** Homologar vendedor e comprador de teste, preferência duplicada, notificações, conciliação e reembolsos no sandbox oficial. Definir migração de contas antigas, autorização dos recursos pagos, nova prova de identidade na exclusão, retenção fiscal, suporte e envio transacional. Aprovar página de venda e [minutas legais e de comunicação](TERMOS-E-COMUNICACAO.md). A validação local não autoriza vendas.

## Retorno seguro

Para interromper apenas o piloto, restaurar o frontend anterior compatível com as mesmas migrações e preservar os documentos mais recentes. Para alterações de banco, suspender gravações e entradas, preservar arquivos e eventos, ensaiar a restauração e comparar versões, permissões e saldos. Avaliar em ordem inversa as reversões de [checkout](PAGAMENTOS.md), [salas](SALAS.md) e [isolamento](SEGURANCA.md). A reversão de segurança retira proteções e exige análise individual. Não aplicar os scripts de reversão automaticamente em ambiente compartilhado.
