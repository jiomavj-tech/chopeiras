/* Cache somente dos arquivos públicos deste aplicativo.
   O mesmo domínio hospeda outros apps GIBA: nunca limpar caches alheios.
   Dados do Firebase não passam pelo service worker.
   Cada versão deve ter o conjunto completo antes de ficar ativa. */
const VERSAO = 'chopeiras-v44';
const ESSENCIAIS = [
  './',
  './index.html',
  './style.css',
  './nucleo.js',
  './arranque.js',
  './base.js',
  './clientes.js',
  './chopeiras.js',
  './importar.js',
  './acessos.js',
  './chamados.js',
  './integracoes.js',
  './servicos.js',
  './orcamento.js',
  './documentos.js',
  './demo.js',
  './manifest.webmanifest',
  './pecas-compressores.json',
  './icone-192.png',
  './icone-512.png',
  './icone-mascara.png'
];

const ESCOPO = self.registration.scope;
const CHAVES = new Set(ESSENCIAIS.map(p => new URL(p, ESCOPO).href));
const PAGINA = new URL('./index.html', ESCOPO).href;
const RAIZ = new URL('./', ESCOPO).href;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO)
    .then(c => c.addAll(ESSENCIAIS.map(p => new Request(new URL(p, ESCOPO), {cache:'reload'}))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => /^chopeiras-v\d+$/.test(k) && k !== VERSAO).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

/* Rede primeiro para evitar misturar código antigo com HTML novo após
   publicação. A cache atual é o fallback offline; não usar caches globais.
   Nunca guardar erro HTTP nem deixar falha da cache apagar a resposta. */
async function redeOuCache(req, chave){
  const c = await caches.open(VERSAO).catch(() => null);
  let resposta;
  try { resposta = await fetch(req, {cache:'no-cache'}); }
  catch (erro) {
    const antiga = c && await c.match(chave);
    return antiga || Response.error();
  }
  if(resposta.ok && !resposta.redirected && c){
    try { await c.put(chave, resposta.clone()); } catch(_) {}
  }
  return resposta;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if(req.method !== 'GET' || req.cache === 'no-store' || req.headers.has('range')) return;

  const url = new URL(req.url);
  const semConsulta = url.origin + url.pathname;
  /* Só páginas do app. ?demo compartilha o mesmo HTML, nunca outro caminho. */
  if(req.mode === 'navigate'){
    if(semConsulta !== RAIZ && semConsulta !== PAGINA) return;
    e.respondWith(redeOuCache(req, PAGINA));
    return;
  }
  if(!CHAVES.has(url.href)) return;
  e.respondWith(redeOuCache(req, url.href));
});
