# Publicar na web: GitHub + Firebase

- **Firebase Hosting:** site estático (pasta `www`), que também é o app instalável (PWA). Domínio: `malhai-fit.com.br`.
- **Cloud Functions:** uma função (`api`, em `us-central1`) com o servidor do conector com IA (MCP e OAuth). O código fica em `api/`; `tools/sync-functions.js` copia para `functions/api` no deploy.
- **Firebase Auth e Firestore:** contas e dados (veja `docs/FIREBASE.md`).
- **Vercel:** publicação antiga, mantida só durante a mudança de endereço (`vercel.json`).

## Publicação automática (GitHub Actions)

Cada push na `main` roda `.github/workflows/firebase.yml`. Ele publica o site quando `www/` muda e a função quando `api/` ou `functions/` mudam. O app instalado se atualiza sozinho na próxima abertura; se houver treino em andamento, ele avisa e espera.

Segredos do repositório (Settings, Secrets and variables, Actions):

- `FIREBASE_SERVICE_ACCOUNT`: o JSON da conta de serviço que publica. Papéis no IAM: Editor, Administrador do Cloud Functions, Administrador do Cloud Run e Usuário da conta de serviço. Os dois administradores são necessários para deixar a função pública (o Editor não altera permissões).
- `MCP_SECRET`: texto aleatório com 32 caracteres ou mais. Trocar esse valor desconecta o conector de quem já ligou.

Sem os segredos, o workflow só avisa e não publica. Para publicar à mão: `npx firebase-tools deploy --only hosting,functions` (com `MCP_SECRET` em `functions/.env.haltera-50d53`).

## Cabeçalhos e cache (`firebase.json`)

O Firebase Hosting guarda arquivos por 1 hora no navegador se nada for dito, e o service worker baixaria versões velhas ao atualizar. Por isso todo arquivo sai com `Cache-Control: no-cache` (revalida com ETag, barato). Exceções: `vendor/` (versionado, 1 ano), `fonts/` (7 dias) e mídia de exercícios (`anim`, `img`, `covers`, `fig`, `figf`, `auth`: 1 dia). As rotas do conector vão para a função pelos `rewrites`.

## Política de segurança (CSP)

O site sai com `Content-Security-Policy` (em `firebase.json`): só roda script do próprio site e do login do Google (`apis.google.com`, `www.gstatic.com`), sem script escrito dentro do HTML, sem `onclick=`/`onerror=` em atributos e sem `eval`. Se algum dia entrar texto malicioso numa tela, o navegador não executa.

- Script novo vai sempre em arquivo `.js` próprio (veja `js/tema-inicial.js`, `js/abertura.js`, `js/pwa.js`). Evento se liga com `addEventListener`.
- Serviço externo novo (outra API, outra imagem de fora) precisa entrar na lista do `firebase.json` e na `CSP_GOOGLE` de `api/_lib/http.js`, que cuida da tela de consentimento do conector. `tests/mcp.test.js` confere se as duas estão iguais.
- A tela de consentimento usa um nonce novo a cada resposta para o seu único script.
- O app Android carrega os arquivos do próprio aparelho e não recebe esses cabeçalhos.

## Domínio

O domínio é ligado em Firebase, Hosting, Adicionar domínio personalizado. Os registros de DNS ficam no Registro.br. Depois disso: `MCP_PUBLIC_URL` em `functions/.env`, `authDomain` em `www/config.js`, domínio autorizado no Firebase Auth e o endereço `https://malhai-fit.com.br/__/auth/handler` no cliente OAuth do Google Cloud.

## Instalação pelo navegador (PWA)

- **Android (Chrome):** cartão "Instalar o MalhAí" no Início e no Perfil. O Chrome gera um WebAPK: o app aparece na lista de apps e em Configurações, Apps, como instalado de verdade.
- **iPhone (Safari):** Compartilhar, Adicionar à Tela de Início. O app mostra essas instruções ao tocar em Instalar.
- **Computador (Chrome/Edge):** ícone de instalar na barra de endereço.

## Site e Play Store ao mesmo tempo

Funciona sem problema e é o recomendado. Os dois usam o mesmo Firebase, então a mesma conta vê os mesmos treinos no celular e no site. A diferença é a atualização: o site muda a cada envio ao GitHub, e o app da loja só quando você envia uma versão nova. Por isso, ao evoluir o formato dos dados, acrescente campos em vez de remover. Lembre de liberar o campo novo nas regras do Firestore antes de publicar.

Depois que o app estiver na Play Store, para convidar quem abre o site no Android a baixar da loja, acrescente ao manifesto `"related_applications": [{"platform": "play", "id": "app.forja.treino"}]` e `"prefer_related_applications": true`.
