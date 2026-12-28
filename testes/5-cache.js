/* Service worker real, release parcial e completa em servidor de teste.
   Banco, identidade e apps alheios não são acessados. */
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
async function esperar(fn,msg){for(let i=0;i<200;i++){if(await fn())return;await new Promise(r=>setTimeout(r,100));}throw Error(msg);}
const raiz=path.join(__dirname,'..'),manifesto=JSON.parse(fs.readFileSync(path.join(raiz,'release-manifest.json'),'utf8'));
const versao=manifesto.version,n=Number(versao.slice('chopeiras-v'.length)),proxima='chopeiras-v'+(n+1);
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const sw=fs.readFileSync(path.join(raiz,'sw.js'),'utf8'),cache=versao+'-'+hash(fs.readFileSync(path.join(raiz,'release-manifest.json'))).slice(0,12);
const original=Object.fromEntries(Object.keys(manifesto.assets).map(p=>[p,fs.readFileSync(path.join(raiz,p))]));
const novo={...original,'index.html':Buffer.from(original['index.html'].toString().replaceAll('?v='+n,'?v='+(n+1))
 .replace('name="giba-release" content="'+n+'"','name="giba-release" content="'+(n+1)+'"').replace('id="versaoApp">versão '+n+'<','id="versaoApp">versão '+(n+1)+'<')),
 'nucleo.js':Buffer.concat([original['nucleo.js'],Buffer.from('\n// FIXTURE-RELEASE-NOVA\n')])};
const m={version:proxima,assets:Object.fromEntries(Object.entries(novo).map(([p,b])=>[p,hash(b)]))};
const json=JSON.stringify(m,null,2)+'\n',cacheNovo=proxima+'-'+hash(json).slice(0,12);
const swNovo=sw.replace("const VERSAO = '"+versao+"'","const VERSAO = '"+proxima+"'")
 .replace(/const MANIFESTO = \{[\s\S]*?\};\nconst MANIFESTO_SHA256 = '[a-f0-9]*';/,'const MANIFESTO = '+json.trim()+";\nconst MANIFESTO_SHA256 = '"+hash(json)+"';");
let releaseNova=false,parcial=false,semRede=false,htmlFalhou=false,pedidoParcial=false;
const tipos={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{
 if(semRede){req.socket.destroy();return;}
 const p=new URL(req.url,'http://localhost').pathname;
 if(p==='/seed')return res.end('<h1>Teste isolado</h1>');
 if(p==='/outro/dados')return res.end('outro app');
 if(!p.startsWith('/chopeiras/')){res.writeHead(404);return res.end();}
 const nome=p.slice('/chopeiras/'.length)||'index.html';
 if(releaseNova&&parcial&&nome==='nucleo.js'&&new URL(req.url,'http://localhost').searchParams.get('v')===String(n+1))pedidoParcial=true;
 if(nome==='index.html'&&htmlFalhou){res.writeHead(503);return res.end('erro temporário');}
 const dados=nome==='sw.js'?(releaseNova?swNovo:sw):releaseNova&&!(parcial&&nome==='nucleo.js')?novo[nome]:original[nome];
 if(!dados){res.writeHead(404);return res.end();}
 res.writeHead(200,{'content-type':tipos[path.extname(nome)]||'application/octet-stream','cache-control':'no-cache'});res.end(dados);
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const ctx=await browser.newContext({viewport:{width:390,height:844}});
  const pg=await ctx.newPage();await ctx.route(/gstatic\.com|googleapis\.com|accounts\.google\.com/,r=>r.abort());
  await pg.goto(base+'/seed');await pg.evaluate(async()=>{for(const k of ['outro-app-v1','chopeiras-v0']){const c=await caches.open(k);await c.put('/seed',new Response('amostra'));}});
  await pg.goto(base+'/chopeiras/?demo');await pg.waitForSelector('#nav button');await pg.waitForFunction(()=>!!navigator.serviceWorker.controller);
  assert((await pg.evaluate(()=>caches.keys())).includes(cache));
  assert((await pg.evaluate(()=>caches.keys())).includes('outro-app-v1'));
  assert(!(await pg.evaluate(()=>caches.keys())).includes('chopeiras-v0'));
  assert.equal(await pg.locator('#versaoApp').innerText(),'versão '+n);
  assert.equal(await pg.evaluate(()=>fetch('/outro/dados').then(r=>r.text())),'outro app');
  assert.equal(await pg.evaluate(async k=>!!await(await caches.open(k)).match('/outro/dados'),cache),false);
  // Deploy parcial: o SW novo e HTML já chegaram, mas núcleo ainda é
  // antigo. Instalação deve falhar sem contaminar ou apagar cache ativa.
  releaseNova=true;parcial=true;
  await pg.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration();await reg.update();});
  for(let i=0;i<100&&!pedidoParcial;i++)await new Promise(r=>setTimeout(r,50));assert(pedidoParcial,'instalação parcial realmente tentou buscar o núcleo');
  await esperar(()=>pg.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();return !r.installing&&!r.waiting;}),'instalação parcial não finalizou');
  assert((await pg.evaluate(()=>caches.keys())).includes(cache));
  assert(!(await pg.evaluate(()=>caches.keys())).includes(cacheNovo));
  assert(!(await pg.evaluate(n=>fetch('./nucleo.js?v='+n).then(r=>r.text()),n)).includes('FIXTURE-RELEASE-NOVA'));
  await pg.reload();await pg.waitForSelector('#nav button');assert.equal(await pg.locator('#versaoApp').innerText(),'versão '+n);
  // Abra uma segunda aba da versão antiga ANTES de instalar a nova,
  // evitando que o próprio register da segunda aba concorra com update().
  const pg2=await ctx.newPage();await pg2.goto(base+'/chopeiras/?demo');await pg2.waitForSelector('#nav button');
  await pg2.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await pg.waitForFunction(()=>!!navigator.serviceWorker.controller);
  // Agora conjunto novo completo: fica aguardando com duas abas antigas.
  parcial=false;
  await pg.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration();await reg.update();});
  await esperar(()=>pg.evaluate(async()=>!!(await navigator.serviceWorker.getRegistration()).waiting),'versão completa não aguardou');
  assert.equal(await pg.locator('#versaoApp').innerText(),'versão '+n);
  assert.equal(await pg.evaluate(v=>fetch('./nucleo.js?v='+v).then(r=>r.status),n+1),503);
  assert(!(await pg.evaluate(n=>fetch('./nucleo.js?v='+n).then(r=>r.text()),n)).includes('FIXTURE-RELEASE-NOVA'));
  const negado=await pg.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration(),c=new MessageChannel();return new Promise(resolve=>{c.port1.onmessage=e=>resolve(e.data.ok);r.waiting.postMessage({tipo:'ATIVAR_VERSAO'},[c.port2]);});});
  assert.equal(negado,false);await pg2.close();await new Promise(r=>setTimeout(r,500));
  await pg.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration(),c=new MessageChannel();await new Promise(resolve=>{navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true});r.waiting.postMessage({tipo:'ATIVAR_VERSAO'},[c.port2]);});});
  await pg.reload();await pg.waitForSelector('#nav button');
  assert.equal(await pg.locator('#versaoApp').innerText(),'versão '+(n+1));
  assert((await pg.evaluate(v=>fetch('./nucleo.js?v='+v).then(r=>r.text()),n+1)).includes('FIXTURE-RELEASE-NOVA'));
  assert.equal(await pg.evaluate(v=>fetch('./nucleo.js?v='+v).then(r=>r.status),n),503);
  assert((await pg.evaluate(()=>caches.keys())).includes(cacheNovo));assert(!(await pg.evaluate(()=>caches.keys())).includes(cache));
  assert((await pg.evaluate(()=>caches.keys())).includes('outro-app-v1'));
  htmlFalhou=true;
  assert.equal(await pg.evaluate(()=>fetch('./index.html?verificar='+Date.now(),{cache:'no-store'}).then(r=>r.status)),503);
  assert.equal(await pg.evaluate(()=>fetch('./index.html').then(r=>r.status)),200);
  htmlFalhou=false;
  // Simula purge cruzado da cache ativa. A navegação precisa reconstruir
  // o conjunto COMPLETO, não apenas arquivos requisitados nesta tela.
  await pg.evaluate(k=>caches.delete(k),cacheNovo);
  await pg.reload();await pg.waitForSelector('#nav button');
  const reparados=await pg.evaluate(async ({k,base})=>{
    const c=await caches.open(k),keys=await c.keys();return keys.map(r=>r.url.slice(base.length)).sort();
  },{k:cacheNovo,base:base+'/chopeiras/'});
  assert.deepEqual(reparados,Object.keys(m.assets).sort(),'purge seguido de reparo deve recompor toda a release, incluindo catálogo e licença não solicitados');
  assert((await pg.evaluate(()=>caches.keys())).includes('outro-app-v1'),'purge/reparo do app não toca cache irmã');
  // Corrompe um byte apenas no cache ativo fictício. Servidor entrega
  // temporariamente o núcleo de outra release; a resposta não pode ser
  // usada, nem a reparação incompleta pode alterar os bytes preservados.
  await pg.evaluate(async k=>{
    const c=await caches.open(k);await c.put(new URL('./nucleo.js',location.href),new Response('CORRUPCAO-FICTICIA'));
    await (await caches.open('chopeiras-v1')).put('/seed',new Response('versao antiga preservada no reparo'));
  },cacheNovo);
  parcial=true;await pg.reload({waitUntil:'domcontentloaded'});
  await pg.getByRole('heading',{name:'Versão indisponível'}).waitFor();
  assert.equal(await pg.locator('#nav button').count(),0);
  assert.equal(await pg.evaluate(async k=>(await(await caches.open(k)).match(new URL('./nucleo.js',location.href))).text(),cacheNovo),'CORRUPCAO-FICTICIA');
  assert((await pg.evaluate(()=>caches.keys())).includes('chopeiras-v1'));
  assert((await pg.evaluate(()=>caches.keys())).includes('outro-app-v1'));
  parcial=false;await pg.getByRole('button',{name:'Tentar novamente'}).click();await pg.waitForSelector('#nav button');
  assert((await pg.evaluate(v=>fetch('./nucleo.js?v='+v).then(r=>r.text()),n+1)).includes('FIXTURE-RELEASE-NOVA'));
  assert((await pg.evaluate(()=>caches.keys())).includes('chopeiras-v1'),'reparo não limpa versões antigas');
  semRede=true;await ctx.setOffline(true);
  await pg.reload({waitUntil:'domcontentloaded'});await pg.waitForSelector('#nav button');
  assert.equal(await pg.locator('#versaoApp').innerText(),'versão '+(n+1));
  // Cold offline com SDK estático presente: perfil limpo não inventa acesso.
  const pg3=await ctx.newPage();await pg3.goto(base+'/chopeiras/',{waitUntil:'domcontentloaded'});
  await pg3.waitForSelector('#agLogin:not([style*="display: none"])');
  assert.equal(await pg3.evaluate(()=>firebase.SDK_VERSION),'10.14.1');
  assert.equal(await pg3.locator('#nav button').count(),0);
  assert(await pg3.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  // Perda de asset offline gera tela honesta, sem abrir shell parcial.
  await pg3.evaluate(async k=>{const c=await caches.open(k);await c.delete(new URL('./vendor/firebase-10.14.1/firebase-app-compat.js',location.href));},cacheNovo);
  await pg3.reload({waitUntil:'domcontentloaded'});await pg3.getByRole('heading',{name:'Versão indisponível'}).waitFor();
  assert.equal(await pg3.locator('#nav button').count(),0);
  assert((await pg3.locator('body').innerText()).includes('Nenhum cadastro ou dado local foi apagado'));
  // Purge integral offline: não simula sessão ou página. Reconecta e
  // restaura todos os recursos da mesma release sem limpar cache alheio.
  await pg3.evaluate(k=>caches.delete(k),cacheNovo);
  await pg3.reload({waitUntil:'domcontentloaded'});await pg3.getByRole('heading',{name:'Versão indisponível'}).waitFor();
  semRede=false;await ctx.setOffline(false);await pg3.getByRole('button',{name:'Tentar novamente'}).click();
  await pg3.waitForSelector('#agLogin:not([style*="display: none"])');
  assert.equal(await pg3.evaluate(()=>firebase.SDK_VERSION),'10.14.1');
  assert.equal(await pg3.locator('#nav button').count(),0);
  assert((await pg3.evaluate(()=>caches.keys())).includes('outro-app-v1'));
  assert((await pg3.evaluate(()=>caches.keys())).includes('chopeiras-v1'));
  const completo=await pg3.evaluate(async ({k,base})=>(await(await caches.open(k)).keys()).map(r=>r.url.slice(base.length)).sort(),{k:cacheNovo,base:base+'/chopeiras/'});
  assert.deepEqual(completo,Object.keys(m.assets).sort());
  console.log('Cache: deploy parcial, duas abas, purge integral, reparo completo, corrupção/versão divergente bloqueada, caches irmãos/antigos preservados, offline e retry em 390px.');
  await ctx.close();
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exit(1);});
