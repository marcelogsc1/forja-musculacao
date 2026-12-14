'use strict';
/* Configuração do servidor MCP do MalhAí.
   Os dados do Firebase abaixo são os mesmos de www/config.js: públicos por natureza (a proteção vem das regras do Firestore).
   A única variável secreta é MCP_SECRET (mínimo 32 caracteres), que sela os tokens emitidos pelo servidor.
   As URLs do Google podem ser trocadas por variáveis de ambiente para os testes automatizados. */
const env = process.env;

module.exports = {
  version: '1.0.0',
  firebase: {
    apiKey: env.FORJA_FIREBASE_API_KEY || 'AIzaSyCzWfoIpOwOiHUMy2V1H7k-KwJ__QAtgtc',
    projectId: env.FORJA_FIREBASE_PROJECT_ID || 'haltera-50d53',
    securetokenUrl: env.FORJA_SECURETOKEN_URL || 'https://securetoken.googleapis.com/v1/token',
    firestoreUrl: (env.FORJA_FIRESTORE_URL || 'https://firestore.googleapis.com').replace(/\/$/, '')
  },
  /* endereço público fixo (opcional). Sem ele, vale o host da requisição (produção e prévias da Vercel). */
  publicUrl: (env.MCP_PUBLIC_URL || '').replace(/\/$/, ''),
  /* fuso usado para "hoje" e para períodos como "últimos 30 dias" */
  timeZone: env.FORJA_TZ || 'America/Sao_Paulo',
  scope: 'forja.read',
  ttl: {
    accessToken: 60 * 60,            // 1 hora
    refreshToken: 90 * 24 * 60 * 60, // 90 dias, renovado a cada uso
    code: 5 * 60,                    // código de autorização: 5 minutos
    ticket: 15 * 60                  // tela de login e consentimento: 15 minutos
  },
  protocolVersions: ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05']
};
