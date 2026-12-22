# Vestly • preparação comercial

Trabalho em `codex/vestly-preparacao-comercial`, a partir de `codex/vestly-mapa-e-integracoes` no commit `16e40c5`. O histórico anterior está em [PROGRESSO.md](PROGRESSO.md). O [relatório de prontidão](docs/PRONTIDAO.md) reúne os testes, riscos e condições de liberação. **As vendas permanecem bloqueadas.**

| Etapa | Evidência local | Próximo critério de aceite |
| --- | --- | --- |
| 1. Estabilidade | Node 24, instalação limpa, tipos, compilação, 15 telas em 4 larguras e abertura offline | Confirmar ambiente reutilizável publicado e medir carregamento em celular |
| 2. Segurança | Supabase local com duas contas, versões, recuperação da cópia na falha de exclusão, proteção de pedidos, RLS, migrações e ensaios de reversão | Repetir na homologação independente, com e-mail e restauração completa |
| **Prioridade de produto • Vestly Hoje** | Orientação, missão ajustável, sessão de revisão, progresso, presença e resumo na tela inicial | [Piloto com A e B](docs/PILOTO-AB.md) com tempo até iniciar e decisão de continuidade |
| 3. Estudos | Replanejamento, vínculos, revisão adaptada, questões e cartões. Retrospectiva em PNG com comparação e compartilhamento. Intercâmbio Anki em texto | Conferir importação no Anki externo, envio da imagem em celulares reais, simulados, redações e evolução em homologação |
| 4. Estuda Junto | Convites de uso único, revogação, privacidade, rankings e reconexão em Chromium | Comparar cronômetros e troca de dia em aparelhos físicos |
| 5. Experiência | Fluxo inicial sem dados, estados de conexão, rótulos, foco e telas pequenas | Avaliação com leitor de tela, teclado, contraste e usuários iniciantes |
| 6. Comércio | R$ 159,90 em pagamento único vitalício, cupons, autorização no servidor, eventos simulados, conferência periódica opcional, fila privada de divergências e minutas | Testar no sandbox do provedor, definir escopo de acesso, validar a migração 01400 com as regras de transição de contas e aprovar textos e atendimento |
| 7. Aceite | Regressão local e procedimentos de reversão documentados | Evidências externas, piloto, recuperação ensaiada e aprovação expressa antes de qualquer lançamento |

## Retomada

1. Conferir branch, alterações pendentes e último commit. Repetir a [validação local](docs/AMBIENTE.md) e revisar os testes em [validation.yml](.github/workflows/validation.yml).
2. Preservar o endereço oficial https://vestly-teste.vercel.app. A prévia da branch funciona localmente no navegador. Para homologação online, confirmar um Supabase exclusivo para testes e auditar o destino. Nunca usar o banco atual como destino implícito. Preparar o retorno do frontend e backups independentes de dados e arquivos.
3. Validar cadastro e recuperação por e-mail, uso em dois aparelhos, privacidade e perda de conexão com contas descartáveis. Liberar o piloto apenas após consentimento e verificação de isolamento.
4. Registrar em D+7 se o estudante identifica a prioridade, explica o motivo e começa em menos de 30 segundos. Corrigir os obstáculos observados antes do aceite. Avaliar pagamentos por um fluxo de homologação separado, sem cobranças reais.
