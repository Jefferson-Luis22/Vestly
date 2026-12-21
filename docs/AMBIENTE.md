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
