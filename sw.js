/* Shell público de uma única versão. Nunca cachear Firebase/Auth/API,
   credenciais, registros, ou recursos de outros aplicativos. */
const VERSAO = 'chopeiras-v64';
const MANIFESTO = {
  "version": "chopeiras-v64",
  "assets": {
    "index.html": "2606ce0b3a29e9be5cc2d3c0ce8bfb562f32988da3dc9dc7ef0cf4667c912696",
    "style.css": "03139556fac8693fc544f54daa62b90583c3f6c4b80949cd67bf05037eb51826",
    "nucleo.js": "c2bf6871fd52af55e5ff46848934574528cdf3d3ff653707d3cc4959a249c874",
    "arranque.js": "33c7242adcb3586f5f0318c34ff1f79285684daf522a74228f313a430bd2f242",
    "base.js": "7adffd5f8574003c0de133f03ebde3e7d428aad67d1cf8d4da8c41ca2b0c3923",
    "clientes.js": "c638a02c4eb597859eba64de4cc25303cdcd5c9d47a1ff72b365b1751b2dc7a5",
    "chopeiras.js": "949447d155e3a9834251cdbebb5b0caa917088f0c6b4185e7413684fc35ae0b5",
    "importar.js": "451250e109a774ee5243540a9bcbecadf9c17a9cf97c8dd766ffacd6fda328be",
    "acessos.js": "7b5d248584a5f6e4dbadddaf66dd5025fcc0ed3e2d50d0d95a510ad7ccba4c20",
    "chamados.js": "b4dcf6d62363772343ba734ea860cf61d1cd867265edc41b061cb791420f93e1",
    "integracoes.js": "0393c71eb1c22011b669549e7ed34f5c89bcba02bd64240ad47e8900b150df5a",
    "servicos.js": "c59ba3b6f4b1821d9785349d146a0212be181047c30a2779ee97f250b9ee8be7",
    "orcamento.js": "387f1730bfb56af2b571302e9825da97b997d6335d31feccfedb9c5b5c52dae3",
    "documentos.js": "ed029c160cb3c8a728c300cb80a4bb4d093183b1e63379980f08bb1de39e2950",
    "demo.js": "01a99f9446dd3af0b87f27814ef4a880f40e35e16f66db0c79b1277111b43d42",
    "manifest.webmanifest": "17ca43468c0d56b6bec884b5e41b6dedfbcc2209fa3aaa2abc4e9b7fbb0d13a0",
    "pecas-compressores.json": "1f55b4bcdedfad403b30a73317c79fa441f0c875a4996f2b51d01d113aebc221",
    "icone-192.png": "3052dae0c6a3821636234c275afa2829c96333711ad936b11e02e122b7437b79",
    "icone-512.png": "fb99aec6d387d9b8c0e65eca93b3b80dbc20021a583c8f3afac99e59d3fe9510",
    "icone-mascara.png": "4e806e9cf974fb4a938dfe27132147b65f32f7c22ed60f2c86c62e384712d8be",
    "vendor/firebase-10.14.1/firebase-app-compat.js": "2ac3f051aa8c357f050c18b6a8d57867f59ed85b61949acf21142139581f5cc4",
    "vendor/firebase-10.14.1/firebase-auth-compat.js": "444be4c9e8bb4d16d2778177bb35fcad0f7b5b3927a81e6095a4978bad324572",
    "vendor/firebase-10.14.1/firebase-firestore-compat.js": "a0f75faf230ae93e1618625b89d32497fed320eae790227c06aace4fc127d9ae",
    "vendor/firebase-10.14.1/LICENSE.txt": "065e45b5674f9bf76670496e5472611b3fbd87fbeaf99336725430a9909cb687"
  }
};
const MANIFESTO_SHA256 = '625a52aaf8ca6fe3c90488d7d109e110f17139f01463d78b5058eefca18316a4';
const CACHE=VERSAO+"-"+MANIFESTO_SHA256.slice(0,12);
const TEMP=CACHE+"-instalando";
const NUMERO=VERSAO.slice("chopeiras-v".length);
const ESCOPO=self.registration.scope;
const PAGINA=new URL("index.html",ESCOPO).href,RAIZ=ESCOPO;
const URLS=new Map(Object.entries(MANIFESTO.assets||{}).map(([p,hash])=>[new URL(p,ESCOPO).href,hash]));
const proprio=k=>/^chopeiras-v\d+(?:-[a-f0-9]{12}(?:-instalando)?)?$/.test(k);
async function respostaVerificada(url,hash){
  const busca=new URL(url);busca.searchParams.set("v",NUMERO);
  const r=await fetch(new Request(busca.href,{cache:"reload",credentials:"same-origin"}));
  if(!r.ok||r.redirected)throw new Error("Arquivo indisponível: "+url);
  const bytes=await r.clone().arrayBuffer();
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
  if(digest!==hash)throw new Error("Outra versão do arquivo: "+url);
  return r;
}
self.addEventListener("install",e=>{
  e.waitUntil((async()=>{
    if(MANIFESTO.version!==VERSAO||!URLS.has(PAGINA)||URLS.size<10)throw new Error("Manifesto inválido.");
    const existia=(await caches.keys()).includes(CACHE);
    const temporario=await caches.open(TEMP);
    try{
      const resultados=await Promise.allSettled([...URLS].map(async([url,hash])=>temporario.put(url,await respostaVerificada(url,hash))));
      if(resultados.some(r=>r.status!=="fulfilled"))throw new Error("Conjunto da versão incompleto.");
      const destino=await caches.open(CACHE);
      for(const url of URLS.keys()){
        const r=await temporario.match(url);if(!r)throw new Error("Arquivo verificado desapareceu.");
        await destino.put(url,r);
      }
      // Atualizações aguardam consentimento explícito em uma única aba
      // ou fechamento natural dos clientes da versão anterior.
    }catch(err){
      if(!existia)await caches.delete(CACHE);
      throw err;
    }finally{await caches.delete(TEMP);}
  })());
});
self.addEventListener("activate",e=>{
  e.waitUntil((async()=>{
    const c=await caches.open(CACHE);
    for(const url of URLS.keys())if(!await c.match(url))throw new Error("Versão incompleta.");
    await Promise.all((await caches.keys()).filter(k=>proprio(k)&&k!==CACHE).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener("message",e=>{
  if(e.data?.tipo!=="ATIVAR_VERSAO"||!e.source?.url?.startsWith(ESCOPO))return;
  e.waitUntil((async()=>{
    const abertas=(await self.clients.matchAll({type:"window",includeUncontrolled:true})).filter(c=>c.url.startsWith(ESCOPO));
    if(abertas.length>1){e.ports[0]?.postMessage({ok:false});return;}
    await self.skipWaiting();
  })());
});
function indisponivel(pagina){
  return pagina?new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Chopeiras</title><h1>Versão indisponível</h1><p>Reconecte e tente novamente. Seus dados não foram apagados.</p><button onclick="location.reload()">Tentar novamente</button>',{status:503,headers:{"Content-Type":"text/html; charset=utf-8"}}):
    new Response("Arquivo da versão indisponível.",{status:503});
}
async function arquivoDaVersao(url,pagina=false){
  const hash=URLS.get(url);
  if(!hash)return indisponivel(pagina);
  try{
    const c=await caches.open(CACHE),cached=await c.match(url);
    if(cached)return cached;
    // Repara apenas com bytes exatos da MESMA release, nunca com a
    // versão que por acaso está sendo publicada no servidor.
    const r=await respostaVerificada(url,hash);await c.put(url,r.clone());return r;
  }catch(_){return indisponivel(pagina);}
}
self.addEventListener("fetch",e=>{
  const req=e.request;
  if(req.method!=="GET"||req.cache==="no-store"||req.headers.has("range"))return;
  const url=new URL(req.url),semConsulta=url.origin+url.pathname;
  if(req.mode==="navigate"){
    if(semConsulta!==RAIZ&&semConsulta!==PAGINA)return;
    e.respondWith(arquivoDaVersao(PAGINA,true));return;
  }
  if(!URLS.has(semConsulta))return;
  if(url.search&&url.search!=="?v="+NUMERO){
    // Um documento de outra versão não recebe byte errado.
    if(url.searchParams.has("v"))e.respondWith(indisponivel(false));
    return;
  }
  e.respondWith(arquivoDaVersao(semConsulta));
});
