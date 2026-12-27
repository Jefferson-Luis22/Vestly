# Desenvolvimento isolado

Cada tarefa do Codex já é isolada. Use o checkout existente em `/workspace/Vestly`. Só crie um worktree se o usuário pedir. Confira `git status -sb` e o commit antes de começar. Para revisar esta entrega, selecione a branch `codex/vestly-preparacao-comercial` e preserve alterações locais.

## Instalação reutilizável

Na configuração de instalação da nuvem use o seguinte comando com Node.js 24. Na máquina local, execute o script na raiz do clone. Ele confere a versão, usa um cache gravável na nuvem, executa npm ci e valida dependências diretas.

```bash
cd /workspace/Vestly && bash scripts/install.sh
```

## Início de uma sessão

Verifique `node -v` e `npm ls --depth=0`. Repita a instalação se faltarem pacotes ou se o lockfile tiver mudado. Inicie o servidor em um terminal dedicado. Ele não sobrevive à restauração da instância.

```bash
cd /workspace/Vestly && bash scripts/local.sh
```

Se a porta 5173 estiver ocupada, use `VESTLY_PORT=5183 bash scripts/local.sh` e ajuste a porta da verificação. Em outro terminal, execute `curl -fsS http://127.0.0.1:5173/ | grep 'Vestly · Seu ritmo'`. Em um perfil limpo, “Abrir Vestly” deve abrir “Seu plano de estudos”. O modo local desativa integrações externas. Não armazene credenciais no snapshot. Encerre o terminal do servidor com Ctrl+C após validar.

Para rodar a validação principal sem integrações:

```bash
set -e
export VITE_SUPABASE_URL='' VITE_SUPABASE_PUBLISHABLE_KEY='' VITE_VAPID_PUBLIC=''
npm run check
npm test
npm run build
node database.mjs
LEGACY=1 node database.mjs
```

Veja os testes no Chromium e os demais serviços em `.github/workflows/validation.yml`. Não publique o build de contas simuladas.

## Prévia do Vestly Hoje na Vercel

A branch `codex/vestly-preparacao-comercial` prepara uma demonstração local quando a integração Git da Vercel expõe `VERCEL=1` e o nome da branch em `VERCEL_GIT_COMMIT_REF`. O build de demonstração ignora variáveis de integração do cliente e é interrompido se `VERCEL_ENV=production`. Para reproduzir sem as variáveis automáticas da Vercel, use `npm run build:homologacao`. A saída está em `dist`. As contas, salas e pagamentos online ficam fora dessa prévia.

1. No projeto **vestly-teste** conectado ao repositório, conferir a aba **Deployments** e localizar a prévia do último commit da branch. Se necessário, usar **Create Deployment** e selecionar a branch de trabalho como origem em **Preview**. Não promover para produção.
2. Antes de compartilhar, verificar na página de entrada **VESTLY HOJE · PRÉVIA LOCAL**. Abrir o Vestly e salvar um perfil fictício. Conferir **Missão de hoje** em Início. Se a página pedir login online, interromper o teste e revisar a configuração de build.
3. Conferir as permissões de compartilhamento da prévia com o destinatário e testar o endereço dele em uma janela privada. O endereço automático de uma prévia pode ser diferente do domínio fixo. Só anunciar a atualização do domínio fixo após conferir seu vínculo com o deployment certo e validar a mesma tela nele.
4. Para suspender a demonstração, revogar o compartilhamento e retornar o alias de testes ao deployment anterior, se tiver sido alterado. Não apagar dados do navegador. Os registros desta prévia estão vinculados ao perfil e ao endereço onde foram criados.

## Automação pelo Codex

Após criar o commit de trabalho, execute `npm run preview:send` com Node 24.22 ou posterior da série 24. O comando confere a origem Git e a branch limpa, verifica tipos, executa testes, compila a demonstração e envia o commit validado para a mesma branch no GitHub. A integração Git da Vercel continua responsável pelo build remoto. Não há segunda implantação via API, alteração de domínio ou promoção.

Para acompanhar o commit atual sem novo envio, execute `npm run preview:status`. A consulta usa apenas GET em api.vercel.com e exige VERCEL_TOKEN em Segredos. Se a conta tiver várias equipes, configure VERCEL_TEAM_ID para a equipe do projeto. Um erro após a confirmação no GitHub não desfaz o envio. Sem confirmação na API, verifique o acesso e repita apenas a consulta. READY indica que a Vercel concluiu o build da prévia, sem atestar o funcionamento da interface.

## Piloto no endereço oficial

O comando `npm run build:oficial` gera o aplicativo online na raiz e uma segunda compilação local em `dist/piloto/`. Essa pasta usa a base `/piloto/`, ignora variáveis VITE, tem manifesto e cache próprios e não recebe o módulo de notificações. A instalação do piloto não exige promover a prévia da branch. Para validar, sirva dist em 127.0.0.1 na porta 4179 com configuração simulada e rode `node piloto.browser.mjs` e `node contas.mjs`.

O link do piloto é público. Usar dados fictícios. O progresso fica no perfil do navegador e não acompanha mudanças de endereço ou aparelho. O servidor de hospedagem recebe as requisições normais de acesso. Uma reversão do frontend remove a rota das novas compilações, mas cópias locais e caches anteriores podem persistir.
