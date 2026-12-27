# Vestly

PWA de estudos para ENEM e vestibulares. Esta versão está em revisão. O mapa funciona no modo local e usa o histórico existente.

**Configuração e publicação** — use [o guia operacional](docs/CONFIGURAR-VESTLY.md) e confira [o progresso](PROGRESSO.md). A única sequência oficial está em supabase/migrations. Os SQL antigos são referências e fixtures de teste. O Pages exige autorização manual nesta entrega.

## Desenvolvimento

Use Node 24. Na raiz, execute npm ci e npm run dev. Sem variáveis, abre em modo local. Para testar contas, copie .env.example para .env.local, preencha os dois valores públicos e autorize o endereço local nas URLs de redirecionamento. Reinicie o servidor.

- npm run check verifica TypeScript.
- npm test executa regras de cálculo e testes de isolamento em PostgreSQL local com autenticação simulada (PGlite).
- npm run build cria dist com o service worker. Use o script completo, não apenas vite build.
- npx vite preview serve a pasta de distribuição.
- node finish.mjs --portable após uma compilação sem credenciais gera Vestly.html na pasta superior. Não envie esse arquivo ao repositório.
- Em Linux com Chromium empacotado, node verify.mjs testa o HTML avulso e grava capturas de teste na pasta superior. node offline.mjs URL testa o cache em modo local servido por HTTP em localhost.

## Limites e privacidade

O modo local usa armazenamento do navegador. Contas online usam documento versionado, RPC de cronômetro e sincronização ao recuperar foco. Evite edições simultâneas do documento. Nenhuma integração externa está homologada para produção. Veja o guia antes de testar.

## Teste reproduzível com duas contas simuladas

Em Linux, após npm ci, execute os comandos abaixo. Use apenas os valores fictícios indicados para este teste. O navegador intercepta as requisições ao domínio de teste. Não publique essa pasta dist.

```sh
VITE_SUPABASE_URL=https://vestly-test.supabase.co VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_mock npm run build
python3 -m http.server 4179 -d dist --bind 127.0.0.1 &
server=$!
node contas.mjs
kill "$server"
```

O teste usa três sessões independentes do Chromium. A primeira registra 16 acertos em 20 questões. A segunda sessão da mesma pessoa deve mostrar 80% ao recuperar o foco. A outra conta deve continuar sem o registro. O teste com o serviço real, incluindo entrega de e-mail e armazenamento privado, continua necessário após publicar.

## Vestly Hoje em revisão

A central em Início usa registros reais para selecionar revisões e resumir o progresso do dia. Consulte [critérios, privacidade e piloto](docs/VESTLY-HOJE.md), [instalação com Node.js 24](docs/AMBIENTE.md) e [estado de validação](ROADMAP.md). As vendas continuam desativadas.
