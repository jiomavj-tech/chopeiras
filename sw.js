/* Shell público de uma única versão. Nunca cachear Firebase/Auth/API,
   credenciais, registros, ou recursos de outros aplicativos. */
const VERSAO = 'chopeiras-v70';
const MANIFESTO = {
  "version": "chopeiras-v70",
  "assets": {
    "index.html": "1062bf0dba8ce845b5661ac95155f6d136a19180c25e9d12b7e6a8e7ca7f1401",
    "style.css": "290b161ed8e04c75e271a20aa7eb198b6bfaafa7a52fd0477a2f25f8dcb24e14",
    "nucleo.js": "6d512a40a4d4c7618be86f6b184cc3a45cea57159db6ea702321d58a5e4bacdd",
    "arranque.js": "a0b4bbef6fa7aa12b7906129bf5aa74498b372656025f7fa39356681675ad4b9",
    "base.js": "f18daf4f444dfaf8d8eff68f22c916331ceeb8c40d2b41508d724146877f6e1a",
    "clientes.js": "818cb98a7da9553c18a8bf50775013eb1fd51665794bd59fc7df110eb8fc77f4",
    "chopeiras.js": "55ee67a10a8573e8e638d7b6903f4b7e8f21b239120ab5503e8216c4fc77f3e0",
    "importar.js": "1fef82d1a241ebb08f73524ca711fde1c28b9463d1bc7879f6d30ded3d5a95f1",
    "acessos.js": "17a0486b37d7e7f3576c8e69fd90e1b521fc6f6aa2cfd525943938d7c8c98edc",
    "chamados.js": "8daad5fba1e777007dff7853eb641e1d1fa7b4d93c9779679c756d587cb81372",
    "integracoes.js": "6d86be9c0df2b1a09b187d5dfc4a26ee492d373b7bb522fdce815fb2b7ff2803",
    "servicos.js": "4b83cb9baea0fb692a1d6d5c954a7d8a835a78efbf8189c349d0470ded1f1574",
    "orcamento.js": "a49568e477d557e385258bc67857919dfb61f682857b005ba833d13291f0751f",
    "documentos.js": "8874e1fe614aa3d341e8a0d61dfa67c953857d699d169efff1615d6dac22d4b5",
    "demo.js": "b42c57839fe6d4b52fe9f92535708b7eaa47a93ceb9bd36bd39dacbbaf4ababf",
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
const MANIFESTO_SHA256 = '5085221d70785cc7f646a89bfaf2c57dbb8985921d26b6d0c40725e571d2605e';
const CACHE=VERSAO+"-"+MANIFESTO_SHA256.slice(0,12);
const TEMP=CACHE+"-instalando",REPARO=CACHE+"-reparando";
const NUMERO=VERSAO.slice("chopeiras-v".length);
const ESCOPO=self.registration.scope;
const PAGINA=new URL("index.html",ESCOPO).href,RAIZ=ESCOPO;
const URLS=new Map(Object.entries(MANIFESTO.assets||{}).map(([p,hash])=>[new URL(p,ESCOPO).href,hash]));
const proprio=k=>/^chopeiras-v\d+(?:-[a-f0-9]{12}(?:-instalando|-reparando)?)?$/.test(k);
async function respostaConfere(r,hash){
  if(!r?.ok||r.redirected)return false;
  try{
    const bytes=await r.clone().arrayBuffer();
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
    return digest===hash;
  }catch(_){return false;}
}
async function respostaVerificada(url,hash){
  const busca=new URL(url);busca.searchParams.set("v",NUMERO);
  const r=await fetch(new Request(busca.href,{cache:"reload",credentials:"same-origin"}));
  if(!await respostaConfere(r,hash))throw new Error("Arquivo indisponível ou outra versão: "+url);
  return r;
}
async function auditarCache(c){
  const exames=await Promise.allSettled([...URLS].map(async([url,hash])=>respostaConfere(await c.match(url),hash)));
  return exames.every(r=>r.status==="fulfilled"&&r.value===true);
}
/* Instala ou recompõe a release inteira em cache temporária. Bytes
   íntegros já existentes são reaproveitados; faltas ou corrupção só
   podem ser reparadas por bytes da mesma release. Falha não apaga
   nenhum cache válido anterior nem copia um conjunto incompleto. */
async function completarCache(nomeTemporario,reutilizar){
  const existia=(await caches.keys()).includes(CACHE);
  const base=existia&&reutilizar?await caches.open(CACHE):null;
  const temporario=await caches.open(nomeTemporario);
  try{
    const resultados=await Promise.allSettled([...URLS].map(async([url,hash])=>{
      const anterior=base&&await base.match(url);
      await temporario.put(url,await respostaConfere(anterior,hash)?anterior:await respostaVerificada(url,hash));
    }));
    if(resultados.some(r=>r.status!=="fulfilled")||!await auditarCache(temporario))throw new Error("Conjunto da versão incompleto.");
    const destino=await caches.open(CACHE);
    for(const url of URLS.keys()){
      const r=await temporario.match(url);if(!r)throw new Error("Arquivo verificado desapareceu.");
      await destino.put(url,r);
    }
    // O cache pode ter sido removido por outra aba/origem durante a
    // cópia. Confere o cache nomeado atual, não só a referência antiga.
    if(!(await caches.keys()).includes(CACHE)||!await auditarCache(await caches.open(CACHE)))throw new Error("Cache removido durante a reparação.");
  }catch(err){
    if(!existia)await caches.delete(CACHE);
    throw err;
  }finally{await caches.delete(nomeTemporario);}
}
let reparando=null;
async function repararCache(){
  if(!reparando){
    reparando=completarCache(REPARO,true).then(()=>true,()=>false).finally(()=>{reparando=null;});
  }
  return reparando;
}
self.addEventListener("install",e=>{
  e.waitUntil((async()=>{
    if(MANIFESTO.version!==VERSAO||!URLS.has(PAGINA)||URLS.size<10)throw new Error("Manifesto inválido.");
    await completarCache(TEMP,false);
    // Atualizações aguardam consentimento explícito em uma única aba
    // ou fechamento natural dos clientes da versão anterior.
  })());
});
self.addEventListener("activate",e=>{
  e.waitUntil((async()=>{
    const c=await caches.open(CACHE);
    if(!await auditarCache(c)&&!await repararCache())throw new Error("Versão incompleta; caches anteriores mantidos.");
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
  return pagina?new Response(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Chopeiras — versão incompleta</title><style>body{font:16px system-ui,sans-serif;margin:24px;line-height:1.5}button{margin:6px;padding:12px;border:1px solid #999;border-radius:8px}</style></head><body><h1>Versão indisponível</h1><p>Alguns arquivos desta versão estão ausentes ou não puderam ser verificados. Nenhum cadastro ou dado local foi apagado.</p><p>Reconecte à internet e tente novamente. Se houver uma versão mais nova, procure atualização sem misturar os arquivos.</p><button onclick="location.reload()">Tentar novamente</button><button onclick="atualizar()">Procurar atualização</button><p id="estado" role="status"></p><script>
async function atualizar(){
 const e=document.getElementById("estado");
 if(!navigator.onLine||!("serviceWorker" in navigator)){e.textContent="Sem conexão ou atualização disponível.";return;}
 try{
  e.textContent="Verificando versão completa…";
  const r=await navigator.serviceWorker.getRegistration();
  if(!r)throw Error();
  await r.update();
  if(r.installing)await new Promise((resolve,reject)=>{const w=r.installing,t=setTimeout(()=>reject(Error()),15000);function mudou(){if(w.state==="installed"||w.state==="activated"){clearTimeout(t);resolve();}else if(w.state==="redundant"){clearTimeout(t);reject(Error());}}w.addEventListener("statechange",mudou);mudou();});
  if(!r.waiting){e.textContent="Nenhuma versão nova completa disponível. Tente novamente.";return;}
  const canal=new MessageChannel(),antigo=navigator.serviceWorker.controller;
  canal.port1.onmessage=a=>{if(a.data?.ok===false)e.textContent="Feche outras abas do aplicativo e tente novamente.";};
  navigator.serviceWorker.addEventListener("controllerchange",()=>{if(navigator.serviceWorker.controller!==antigo)location.reload();},{once:true});
  r.waiting.postMessage({tipo:"ATIVAR_VERSAO"},[canal.port2]);
 }catch(_){e.textContent="Não foi possível confirmar a atualização. Os dados não foram apagados.";}
}
</script></body></html>`,{status:503,headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}}):new Response("Arquivo da versão indisponível.",{status:503});
}
async function arquivoDaVersao(url,pagina=false){
  const hash=URLS.get(url);if(!hash)return indisponivel(pagina);
  try{
    let c=await caches.open(CACHE),cached=await c.match(url);
    if(pagina){
      if(!await auditarCache(c)&&!await repararCache())return indisponivel(true);
      c=await caches.open(CACHE);cached=await c.match(url);
    }else if(!await respostaConfere(cached,hash)){
      if(!await repararCache())return indisponivel(false);
      c=await caches.open(CACHE);cached=await c.match(url);
    }
    return await respostaConfere(cached,hash)?cached:indisponivel(pagina);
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
