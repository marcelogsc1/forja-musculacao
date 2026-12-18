# Servidor MCP do MalhAí (conexão com ChatGPT, Claude e outros apps de IA)

O MalhAí tem um servidor MCP remoto, somente leitura, em `https://malhai-fit.com.br/mcp`.
Quem tem conta do MalhAí conecta esse endereço no app de IA, entra na conta e autoriza. Depois a IA consegue
consultar perfil, treinos, progressão, recordes, rotinas e medidas. Guia para as pessoas: `www/conectar-ia.html`.

## Ativar (uma vez)

1. Na Vercel, abra o projeto **forja-musculacao**, **Settings**, **Environment Variables**.
2. Crie `MCP_SECRET` com um texto aleatório de 32 caracteres ou mais, para **Production** e **Preview**.
   Esse valor sela os tokens. Trocá-lo desconecta todos os apps de IA de todo mundo (útil se vazar).
3. Faça um novo deploy (**Deployments**, os três pontos do último, **Redeploy**).
4. Confira: `https://malhai-fit.com.br/.well-known/oauth-authorization-server` deve mostrar um JSON.

Nada mais é necessário: o servidor usa o mesmo Firebase do app, sem chave de administrador.
Se a chave de API do Firebase estiver restrita por referenciador, o servidor já se apresenta com o endereço do site.
O domínio `malhai-fit.com.br` precisa estar em Firebase, Authentication, Settings, Authorized domains (já está, porque o app usa login com Google nele). No Firebase, o servidor roda na função `api` (`functions/index.js`) e o segredo vem do GitHub Actions (veja `docs/DEPLOY.md`).

## Como funciona

```
App de IA ──POST /mcp (sem token)──▶ 401 + WWW-Authenticate (aponta os metadados)
          ──GET /.well-known/oauth-protected-resource/mcp, /.well-known/oauth-authorization-server
          ──POST /oauth/register (registro dinâmico) ou client_id como URL (Client ID Metadata Document)
          ──abre /oauth/authorize (PKCE S256) ─▶ tela do MalhAí: login Firebase + "Permitir acesso"
          ──POST /oauth/token ─▶ access token (1 h) + refresh token (90 dias, com rotação)
          ──POST /mcp com Bearer ─▶ ferramentas
```

- **Sem banco de dados.** Clientes registrados, códigos e tokens são JSON cifrados (AES-256-GCM, chave derivada de `MCP_SECRET`).
- **Sem privilégio de administrador.** O token guarda, cifrado, o refresh token do login da pessoa no Firebase. A cada uso o servidor
  troca por um ID token e lê o Firestore pela API REST como a própria pessoa. As regras do Firestore continuam valendo:
  só o dono lê, só com e-mail confirmado. O servidor não tem como ler a conta de outra pessoa.
- **Desconectar.** Em Configurações, Conectar com IA, "Desconectar todos os apps de IA" aumenta `prefs.mcpGen`.
  O servidor compara esse número com o do token e recusa os antigos na hora. Trocar a senha também revoga (o Firebase invalida o login).
- **O que fica de fora:** fotos de evolução, foto do perfil e mídia. Treinos em andamento e rascunhos não aparecem.

## Ferramentas

| Nome | O que faz |
|---|---|
| `get_profile` | Perfil e visão geral: objetivo, nível, idade, altura, peso atual, rotina ativa, totais e datas |
| `get_training_summary` | Período (padrão 30 dias) × período anterior: treinos, minutos, séries, volume, recordes, séries por músculo, semanas, maiores ganhos e quedas |
| `list_workouts` | Treinos concluídos com filtros de data e exercício, paginação por `cursor` |
| `get_workout` | Um treino série por série (por `id` ou `date`) |
| `list_exercises` | Exercícios registrados com última série, força estimada, maior carga |
| `get_exercise_progress` | Histórico, recordes, variação e prescrição de um exercício; aceita o nome em português e devolve candidatos se for ambíguo |
| `get_personal_records` | Recordes por exercício e recordes quebrados no período |
| `get_routines` | Rotinas, agenda da semana, próximo treino |
| `get_body_measurements` | Peso e medidas ao longo do tempo, com variação |
| `search`, `fetch` | Busca por texto e leitura completa do item, no formato que o ChatGPT usa |

As contas seguem o app: série válida = feita, não é aquecimento e tem repetições; força estimada = Epley (kg × (1 + reps/30));
recorde = treino em que a força estimada ou a maior carga superou todos os anteriores.

## Arquivos

- `api/forja.js`: função única do servidor (as rotas chegam pelos `rewrites` de `firebase.json`, ou de `vercel.json` na Vercel)
- `api/_lib/`: `oauth.js` (autorização), `mcp.js` (protocolo), `tools.js` (ferramentas), `data.js` (contas), `firebase.js` (leitura como a pessoa), `crypto.js` (tokens selados), `page.js` (tela de login e consentimento)
- `api/_lib/catalog.json`: nomes dos exercícios. **Regere sempre que mudar o catálogo do app:** `npm run mcp:catalog`
- `www/conectar-ia.html`: guia público; `www/sw.js` não passa `/mcp`, `/oauth` e `/.well-known` pelo cache

## Testes e uso local

```
npm run test:mcp        # 86 verificações: OAuth, protocolo, cada ferramenta, isolamento, revogação, tela no navegador
npm run test:mcp-sdk    # cliente oficial (@modelcontextprotocol/sdk) fazendo o fluxo completo sozinho
MCP_SECRET=... npm run mcp:dev   # servidor local em http://localhost:8787/mcp (usa o Firebase de verdade)
```

Para inspecionar à mão: `npx @modelcontextprotocol/inspector`, transporte Streamable HTTP, URL do servidor.

## Limites conhecidos

- Tokens selados não podem ser revogados um por um; o controle é a geração (`mcpGen`) por conta e a validade curta do token de acesso.
- A proteção contra reutilização do código de autorização é por instância; o código vale 5 minutos e exige o `code_verifier` (PKCE).
- O cache de leitura dura 20 segundos por instância: um treino salvo agora aparece para a IA em até 20 segundos.
