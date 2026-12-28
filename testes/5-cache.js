/* Service worker real, em origem de teste com dois aplicativos e sem Firebase. */
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT || 'playwright');
const raiz = path.join(__dirname,'..');
const versao = fs.readFileSync(path.join(raiz,'sw.js'),'utf8').match(/const VERSAO = '(chopeiras-v\d+)'/)[1];
const tipos = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webmanifest':'application/manifest+json'};
let htmlFalhou = false, mudou = false, semRede = false;
const server = http.createServer((req,res)=>{
  if(semRede){req.socket.destroy();return;}
  const p = new URL(req.url,'http://localhost').pathname;
  if(p === '/seed') {res.writeHead(200,{'content-type':'text/html'});return res.end('<h1>Teste isolado</h1>');}
  if(p === '/outro/dados') {res.writeHead(200);return res.end('outro app');}
  if(!p.startsWith('/chopeiras/')) {res.writeHead(404);return res.end();}
  const nome = p.slice('/chopeiras/'.length) || 'index.html';
  if(nome === 'index.html' && htmlFalhou) {res.writeHead(503);return res.end('erro temporário');}
  const alvo = path.join(raiz,nome);
  try{
    let dados = fs.readFileSync(alvo);
    if(nome === 'nucleo.js' && mudou) dados = Buffer.concat([dados,Buffer.from('\n// versao de teste atualizada')]);
    res.writeHead(200,{'content-type':tipos[path.extname(alvo)] || 'application/octet-stream','cache-control':'no-cache'});
    res.end(dados);
  }catch(e){res.writeHead(404);res.end();}
});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base = 'http://127.0.0.1:'+server.address().port;
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM || undefined});
  try{
    const ctx = await browser.newContext({viewport:{width:390,height:844}});
    const page = await ctx.newPage();
    await ctx.route(/gstatic\.com|googleapis\.com|accounts\.google\.com/, r=>r.abort());
    await page.goto(base+'/seed');
    await page.evaluate(async()=>{
      for(const k of ['outro-app-v1','chopeiras-v0']){
        const c=await caches.open(k); await c.put('/seed',new Response('amostra'));
      }
    });
    await page.goto(base+'/chopeiras/?demo');
    await page.waitForSelector('#nav button');
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
    const ks = await page.evaluate(()=>caches.keys());
    assert(ks.includes(versao),'cache atual ativa');
    assert(ks.includes('outro-app-v1'),'cache do outro app preservada');
    assert(!ks.includes('chopeiras-v0'),'cache antiga do próprio app removida');
    assert(await page.evaluate(async()=>{
      const c=await caches.open('outro-app-v1'); return !!await c.match('/seed');
    }),'conteúdo do outro aplicativo preservado');
    mudou = true;
    assert((await page.evaluate(()=>fetch('./nucleo.js').then(r=>r.text()))).includes('versao de teste atualizada'),'busca online código novo');
    assert.equal(await page.evaluate(()=>fetch('/outro/dados').then(r=>r.text())),'outro app');
    assert.equal(await page.evaluate(async()=>!!await (await caches.open(await caches.keys().then(ks=>ks.find(k=>/^chopeiras-v\d+$/.test(k))))).match('/outro/dados')),false,'não guarda recurso do outro app');
    htmlFalhou=true;
    assert.equal(await page.evaluate(()=>fetch('./index.html').then(r=>r.status)),503,'erro HTTP não vira HTML válido');
    htmlFalhou=false;
    /* CDP pode não aplicar offline ao processo do SW; o servidor também
       derruba conexões, tornando a perda de rede verificável. */
    semRede=true;
    await ctx.setOffline(true);
    assert.equal(await page.evaluate(()=>fetch('./index.html?verificar='+Date.now(),{cache:'no-store'}).then(()=>true,()=>false)),false,'consulta sem cache não finge rede');
    await page.reload({waitUntil:'domcontentloaded'});
    await page.waitForSelector('#nav button');
    assert((await page.locator('#nav').innerText()).includes('Chopeiras'),'demo abre sem internet');
    assert((await page.evaluate(()=>fetch('./nucleo.js').then(r=>r.text()))).includes('versao de teste atualizada'),'fallback usa código atualizado');
    console.log('Cache: isolamento, atualização, erro HTTP, no-store e abertura offline em 390 px aprovados (10 verificações).');
    await ctx.close();
  }finally{
    await browser.close();server.close();
  }
})().catch(e=>{console.error(e);server.close();process.exit(1)});
