/* SDK real, autenticação e banco exclusivamente em Firebase DEMO local.
   Dados inventados; nunca carrega configuração real nem servidor externo. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
const {initializeTestEnvironment}=require('@firebase/rules-unit-testing');
const {doc,setDoc}=require('firebase/firestore');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
const raiz=path.join(__dirname,'..'),projeto='demo-chopeiras-v64';
const manifesto=JSON.parse(fs.readFileSync(path.join(raiz,'release-manifest.json'),'utf8'));
const assets=Object.fromEntries(Object.keys(manifesto.assets).map(p=>[p,fs.readFileSync(path.join(raiz,p))]));
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
let arranque=assets['arranque.js'].toString('utf8');
const cfg={projectId:projeto,appId:'1:123456:web:fixture',apiKey:'fake-api-key',authDomain:'localhost',storageBucket:projeto+'.appspot.com',messagingSenderId:'123456'};
for(const [k,v] of Object.entries(cfg))arranque=arranque.replace(new RegExp('('+k+':\\s*)"[^"]*"'),(_,antes)=>antes+'"'+v+'"');
arranque=arranque.replace('firebase.initializeApp(CFG);','firebase.initializeApp(CFG); firebase.auth().useEmulator("http://127.0.0.1:9099",{disableWarnings:true});')
 .replace('const fs = firebase.firestore();','const fs = firebase.firestore(); fs.useEmulator("127.0.0.1",8080);');
assert(arranque.includes('firebase.auth().useEmulator("http://127.0.0.1:9099"')&&arranque.includes('fs.useEmulator("127.0.0.1",8080)')&&arranque.includes('demo-chopeiras-v64'));
assets['arranque.js']=Buffer.from(arranque);
const m={version:manifesto.version,assets:Object.fromEntries(Object.entries(assets).map(([p,b])=>[p,hash(b)]))};
const json=JSON.stringify(m,null,2)+'\n',cache=m.version+'-'+hash(json).slice(0,12);
const sw=fs.readFileSync(path.join(raiz,'sw.js'),'utf8').replace(/const MANIFESTO = \{[\s\S]*?\};\nconst MANIFESTO_SHA256 = '[a-f0-9]*';/,'const MANIFESTO = '+json.trim()+";\nconst MANIFESTO_SHA256 = '"+hash(json)+"';");
let offline=false;
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webmanifest':'application/manifest+json','.txt':'text/plain'};
const servidor=http.createServer((req,res)=>{
 if(offline){req.socket.destroy();return;}
 const p=new URL(req.url,'http://localhost').pathname, nome=p==='/'?'index.html':p.replace(/^\//,'');
 const bytes=nome==='sw.js'?sw:assets[nome];
 if(!bytes){res.writeHead(404);return res.end();}
 res.writeHead(200,{'content-type':mime[path.extname(nome)]||'application/octet-stream','cache-control':'no-cache'});res.end(bytes);
});
(async()=>{
 const env=await initializeTestEnvironment({projectId:projeto,firestore:{rules:fs.readFileSync(path.join(raiz,'firestore.rules'),'utf8')}});
 const email='sdk-fixture@fixture.invalid';
 await env.clearFirestore();
 await env.withSecurityRulesDisabled(async c=>{
   const d=c.firestore();
   await setDoc(doc(d,'convites',email),{clienteId:'c1'});
   await setDoc(doc(d,'clientes','c1'),{nomeFantasia:'EMPRESA-SINTETICA'});
   await setDoc(doc(d,'chopeiras','h1'),{codigo:'EQUIPAMENTO-FICTICIO',clienteId:'c1'});
   await setDoc(doc(d,'ordens','o1'),{numero:'OS-OFFLINE-FIXTURE',status:'aberto',clienteId:'c1',chopeiraId:'h1',chopeiraCodigo:'EQUIPAMENTO-FICTICIO',historico:[],fotos:[],agenda:{}});
 });
 await new Promise(r=>servidor.listen(0,'127.0.0.1',r));
 const porta=servidor.address().port,base='http://127.0.0.1:'+porta;
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const contexto=await b.newContext({viewport:{width:390,height:844}});
  await contexto.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.hostname!=='127.0.0.1'||![String(porta),'8080','9099'].includes(u.port))return r.abort();
    if(offline&&u.port!==String(porta))return r.abort();
    return r.continue();
  });
  const pg=await contexto.newPage();
  await pg.goto(base+'/');await pg.waitForSelector('#agLogin:not([style*="display: none"])',{timeout:30000});
  await pg.waitForFunction(()=>!!navigator.serviceWorker.controller);
  assert.equal(await pg.evaluate(()=>firebase.SDK_VERSION),'10.14.1');
  // Limpo, sem autenticação: offline não inventa acesso nem dados.
  offline=true;await contexto.setOffline(true);await pg.reload({waitUntil:'domcontentloaded'});
  await pg.waitForSelector('#agLogin:not([style*="display: none"])',{timeout:30000});
  assert.equal(await pg.locator('#nav button').count(),0);
  assert.equal(await pg.evaluate(()=>firebase.auth().currentUser===null),true);
  assert.equal(await pg.evaluate(()=>firebase.SDK_VERSION),'10.14.1');
  // Restabelece SOMENTE emuladores locais; cria sessão fictícia e lê
  // os dados que foram disponibilizados ao cliente, para o cache do SDK.
  offline=false;await contexto.setOffline(false);await pg.reload();
  await pg.waitForSelector('#agLogin:not([style*="display: none"])');
  await pg.evaluate(async email=>{await firebase.auth().createUserWithEmailAndPassword(email,'fixture-only-123456');},email);
  await pg.waitForFunction(()=>EU.clienteId==='c1'&&CARGA.estado==='servidor'&&ORDENS.some(o=>o.id==='o1'),null,{timeout:45000});
  await pg.waitForFunction(()=>PERSISTENCIA==='ok',null,{timeout:30000});
  await pg.waitForFunction(()=>document.querySelector('#tela').innerText.includes('EQUIPAMENTO-FICTICIO'));
  // Cold start offline da sessão confirmada, sem credenciais copiadas
  // pelo app ou pelo SW; SDK gerencia sua persistência já existente.
  offline=true;await contexto.setOffline(true);await pg.reload({waitUntil:'domcontentloaded'});
  await pg.waitForFunction(()=>EU.clienteId==='c1'&&CARGA.estado==='local'&&ORDENS.some(o=>o.id==='o1'),null,{timeout:60000});
  assert(!(await pg.locator('#authGate').isVisible()));
  assert((await pg.locator('#faixaCarga').innerText()).includes('dados disponíveis no aparelho')||
    (await pg.locator('#faixaCarga').innerText()).includes('Dados disponíveis no aparelho'));
  await pg.waitForFunction(()=>document.querySelector('#tela').innerText.includes('EQUIPAMENTO-FICTICIO'));
  const chaves=await pg.evaluate(async k=>(await(await caches.open(k)).keys()).map(r=>new URL(r.url).pathname.slice(1)).sort(),cache);
  assert.deepEqual(chaves,Object.keys(m.assets).sort(),'cache contém exclusivamente manifesto de assets');
  assert(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  // Reconecta a sessão fictícia e preserva o rascunho quando o perfil
  // continua autorizado. Não relê convite nem grava admissão.
  await pg.evaluate(()=>novoChamado());
  await pg.fill('#ch_problema','RASCUNHO-OFFLINE-FICTICIO');
  offline=false;await contexto.setOffline(false);
  await pg.waitForFunction(()=>["confirmado","incerto"].includes(SESSAO_PORTAO?.estado),null,{timeout:45000});
  if(await pg.evaluate(()=>SESSAO_PORTAO.estado)==="incerto"){
    await pg.click('#agRevalidarBt');
    await pg.waitForFunction(()=>SESSAO_PORTAO.estado==="confirmado",null,{timeout:45000});
  }
  assert.equal(await pg.locator('#ch_problema').inputValue(),'RASCUNHO-OFFLINE-FICTICIO');
  const uid=await pg.evaluate(()=>firebase.auth().currentUser.uid);
  // Revoga SOMENTE o perfil fictício no emulador enquanto o cliente
  // está offline. Reconexão tem de ocultar os dados e encerrar o rascunho.
  offline=true;await contexto.setOffline(true);
  await env.withSecurityRulesDisabled(async c=>{
    await setDoc(doc(c.firestore(),'usuarios',uid),{ativo:false,bloqueado:true},{merge:true});
  });
  offline=false;await contexto.setOffline(false);
  await pg.waitForFunction(()=>["revogado","incerto"].includes(SESSAO_PORTAO?.estado),null,{timeout:45000});
  if(await pg.evaluate(()=>SESSAO_PORTAO.estado)==="incerto"){
    await pg.click('#agRevalidarBt');
    await pg.waitForFunction(()=>SESSAO_PORTAO.estado==="revogado",null,{timeout:45000});
  }
  assert(await pg.locator('#agRevalidar').isVisible());
  assert.equal(await pg.locator('#tela input').count(),0);
  assert.equal(await pg.evaluate(()=>[EU.uid,ORDENS.length,CHOPEIRAS.length,recusaAcessoNestaAba(firebase.auth().currentUser.uid)].join('|')), '|0|0|true');
  offline=true;await contexto.setOffline(true);await pg.reload({waitUntil:'domcontentloaded'});
  await pg.waitForSelector('#agFalha:not([style*="display: none"])',{timeout:60000});
  assert.equal(await pg.locator('#nav button').count(),0);
  await contexto.close();
  console.log('SDK real 10.14.1, emuladores auth/firestore: perfil limpo offline continua sem acesso, sessão fictícia previamente confirmada abre dados locais, cache apenas assets.');
 }finally{await b.close();servidor.close();await env.cleanup();}
})().catch(e=>{console.error(e);servidor.close();process.exit(1);});
