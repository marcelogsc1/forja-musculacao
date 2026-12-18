/* Configuração do MalhAí
   firebase: firebaseConfig do projeto (Console do Firebase > Configurações do projeto > Seus apps > App da Web).
             Esses valores são públicos por natureza; a proteção dos dados vem das regras (firestore.rules).
   Para voltar a funcionar sem conta, troque apiKey por 'COLE_AQUI'. */
window.FORJA_CONFIG = {
  firebase: {
    apiKey: 'AIzaSyCzWfoIpOwOiHUMy2V1H7k-KwJ__QAtgtc',
    /* v4.55.1: o login com Google passa pelo domínio do app, que aparece na tela do Google no lugar de haltera-50d53.firebaseapp.com.
       Depende de https://malhai-fit.com.br/__/auth/handler no cliente OAuth do Google Cloud e do domínio autorizado no Firebase Auth. */
    authDomain: 'malhai-fit.com.br',
    projectId: 'haltera-50d53',
    storageBucket: 'haltera-50d53.firebasestorage.app',
    messagingSenderId: '121379477082',
    appId: '1:121379477082:web:80df97370b045c0263aa63'
  },
  /* Opcional: chave do site do reCAPTCHA v3 para o App Check na versão web. */
  appCheckSiteKey: ''
};
