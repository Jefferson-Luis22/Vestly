# Vestly

Seu ritmo até a aprovação. Aplicativo em português com React, TypeScript, Vite, Tailwind, Lucide, Recharts, Supabase e PWA. Não há cobranças nem banco de questões. O registro de acertos usa somente quantidades informadas pelo estudante.

## Antes de compartilhar

Este pacote inclui o código-fonte. Extraia o ZIP antes de enviar os arquivos ao GitHub. Para publicar, siga os passos abaixo. A versão online requer internet. O histórico local antigo só passa para a conta por exportação e importação manual. Guarde uma cópia antes da mudança.

## Publicar com contas individuais

1. Crie um repositório vazio chamado vestly no GitHub e um projeto novo no Supabase. Escolha uma senha forte para o banco e não a coloque no aplicativo. Use um projeto exclusivo para este app, pois a exclusão de conta apaga o usuário desse projeto.
2. No editor SQL do Supabase, execute uma vez o conteúdo completo de **supabase/setup.sql**. Depois execute **supabase/storage.sql**. A primeira migração configura o registro privado da conta, controle de acesso e função de exclusão. A segunda cria um bucket privado para uma cópia JSON opcional de até 5 MB por conta. Confirme que as duas execuções terminaram com sucesso.
3. Em Authentication, habilite o provedor de e-mail, confirmação de endereço e senha mínima de 8 caracteres. Em URL Configuration, coloque em Site URL e nas URLs permitidas o endereço exato, com barra final, por exemplo https://SEU-USUARIO.github.io/vestly/ . Ajuste se o nome do repositório for outro. Configure o envio de e-mails para destinatários externos (SMTP próprio pode ser necessário). Teste com um endereço que não seja da equipe do projeto. Não divulgue o link antes desse teste.
4. Copie a URL do projeto e a chave **publishable**. No GitHub, em Settings → Secrets and variables → Actions → Variables, crie as variáveis de repositório VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY. Use apenas a chave pública. Nunca inclua service_role, secret, senha do banco ou arquivos .env no GitHub. Os valores VITE ficam visíveis no navegador.
5. Em Settings → Pages, selecione GitHub Actions como fonte. Descompacte o ZIP e coloque os arquivos na raiz do repositório, inclusive a pasta oculta .github. O arquivo package.json deve estar na raiz. Se usar Git, execute na pasta descompactada, substituindo SEU-USUARIO.

```sh
git init -b main
git add .
git commit -m "Vestly"
git remote add origin https://github.com/SEU-USUARIO/vestly.git
git push -u origin main
```

6. Acompanhe a execução Vestly em Actions. Após o sucesso, abra o endereço do Pages. O fluxo de publicação interrompe a compilação se faltar a URL HTTPS ou a chave que começa com sb_publishable_. Corrija e rode o workflow novamente. Para atualizar uma instalação antiga, feche as abas do aplicativo e reabra.
7. Cadastre duas contas em perfis separados do navegador. Confirme os e-mails, teste a recuperação de senha, registre uma sessão em A e confira se B continua zerada. Reabra A em outro dispositivo e verifique o histórico. Teste também a cópia privada, a saída e a exclusão com conta descartável. Para excluir, saia e entre novamente antes de confirmar.
8. No modo local, exporte sua cópia JSON. Na conta online vazia, abra Perfil → Importar cópia pessoal. A importação substitui o histórico da conta. Use somente sua própria cópia. Nunca envie os arquivos exportados ao repositório.
9. Em Convidar amigos, copie o link, abra o WhatsApp ou mostre o QR Code. Cada pessoa deve criar a própria conta. Use a opção de instalação do navegador ou, no Safari do iPhone, Compartilhar → Adicionar à Tela de Início.

## Desenvolvimento

Use Node 24. Na raiz, execute npm ci e npm run dev. Sem variáveis, abre em modo local. Para testar contas, copie .env.example para .env.local, preencha os dois valores públicos e autorize o endereço local nas URLs de redirecionamento. Reinicie o servidor.

- npm run check verifica TypeScript.
- npm test executa regras de cálculo e testes de isolamento em PostgreSQL local com autenticação simulada (PGlite).
- npm run build cria dist com o service worker. Use o script completo, não apenas vite build.
- npx vite preview serve a pasta de distribuição.
- node finish.mjs --portable após uma compilação sem credenciais gera Vestly.html na pasta superior. Não envie esse arquivo ao repositório.
- Em Linux com Chromium empacotado, node verify.mjs testa o HTML avulso e grava capturas de teste na pasta superior. node offline.mjs URL testa o cache em modo local servido por HTTP em localhost.

## Limites e privacidade

A interface é armazenada em cache após o primeiro acesso. As contas online precisam de conexão para autenticar, carregar e salvar. O estado é gravado por conta em um único documento versionado. Com a página visível e sem formulário de edição aberto, o app consulta a versão a cada 30 segundos e ao recuperar o foco ou a conexão. Aguarde a atualização antes de editar em outro aparelho e evite editar em duas abas ao mesmo tempo. Uma gravação com versão desatualizada é recusada. O cronômetro em andamento é local e sincroniza a sessão apenas depois de registrar. Não há fila de gravação offline para contas online.

Os lembretes dependem do app aberto e do navegador. Os intervalos de revisão sugerem datas conforme a avaliação informada. O relatório em Evolução é calculado ao abrir e permite exportar em JSON ou baixar um cartão PNG. Use períodos personalizados para meses e anos exatos. Os modelos de redação são anotações editáveis, não correções oficiais. Imagens de até 350 KB ficam nos registros. Evite anexar material sensível. O sistema é voltado para um grupo pequeno. Acompanhe as cotas dos serviços externos.

Antes de distribuir, personalize o aviso de privacidade com contato do responsável, finalidade, retenção e suporte aos usuários. Revise as configurações para o público pretendido, em especial menores. A versão não passou por auditoria de produção, homologação de e-mails ou testes em aparelhos físicos.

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
