const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const pg=await b.newPage({viewport:{width:320,height:820}});
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|calendar\.google\.com|wa\.me|\/sw\.js(\?|$)/,r=>r.abort());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{
   __LOJA.clientes={ca:{nomeFantasia:'NOME-FICTICIO-ALFA',contato:'Alfa',whatsapp:'48999990001',cpf:'00000000000',endereco:'RUA-FICTICIA'},
     cb:{nomeFantasia:'NOME-FICTICIO-BETA',contato:'Beta',whatsapp:'48999990002'}};
   __LOJA.chopeiras={h1:{codigo:'FIC-01',clienteId:'ca'},h2:{codigo:'FIC-02',clienteId:'cb'}};
   __LOJA.ordens={refFicticia:{numero:'OS-DUP',clienteId:'ca',chopeiraId:'h1',chopeiraCodigo:'FIC-01',status:'aberto',historico:[],agenda:{}},
     outro:{numero:'OS-DUP',clienteId:'cb',chopeiraId:'h2',chopeiraCodigo:'FIC-02',status:'\u0001=ORIGINAL-FICTICIO',historico:[],agenda:{}}};__salvarLoja();
  });
  await pg.reload();await pg.waitForSelector('#nav button');await pg.waitForFunction(()=>CARGA.temDados&&ORDENS.length===2);
  await pg.evaluate(()=>{
   irPara('clientes');window.__aberturas=[];window.__copias=[];window.__partilhas=[];
   window.open=(...a)=>__aberturas.push(a);
   Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>__copias.push(t)}});
   Object.defineProperty(navigator,'share',{configurable:true,value:async d=>{__partilhas.push(d);throw new DOMException('cancelado','AbortError');}});
   window.__dbOriginal=db;
   db={...__dbOriginal,collection(n){const c=__dbOriginal.collection(n);if(n!=='clientes')return c;
     return {...c,doc(id){const d=c.doc(id);if(id!=='ca')return d;
      return {...d,get:(...args)=>new Promise(r=>window.__soltarAlfa=async()=>r(await d.get(...args)))};}}}};
   window.__alfa=convidarCliente('ca');
  });
  await pg.waitForFunction(()=>typeof __soltarAlfa==='function');
  await pg.evaluate(()=>convidarCliente('cb'));await pg.waitForSelector('#previaMensagem');
  assert((await pg.locator('#previaMensagem').innerText()).includes('NOME-FICTICIO-BETA'));
  await pg.evaluate(async()=>{await __soltarAlfa();await __alfa;db=__dbOriginal;});
  assert(!(await pg.locator('#previaMensagem').innerText()).includes('ALFA'));
  assert.deepEqual(await pg.evaluate(()=>[__aberturas.length,__copias.length]),[0,0]);
  await pg.getByRole('button',{name:'Compartilhar texto',exact:true}).click();
  assert.deepEqual(await pg.evaluate(()=>[__partilhas.length,__copias.length,__aberturas.length]),[1,0,0]);
  await pg.getByRole('button',{name:'Copiar texto',exact:true}).click();assert.equal(await pg.evaluate(()=>__copias.length),1);
  assert(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'prévia 320px');
  await pg.setViewportSize({width:390,height:844});assert(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'prévia 390px');
  await pg.getByRole('button',{name:'Abrir WhatsApp',exact:true}).click();
  assert.deepEqual(await pg.evaluate(()=>[__aberturas[0][0].split('?')[0],__aberturas[0][2]]),['https://wa.me/5548999990002','noopener,noreferrer']);
  await pg.evaluate(()=>convidarCliente('cb'));await pg.waitForSelector('#previaMensagem');
  await pg.evaluate(()=>{CLIENTES.find(c=>c.id==='cb').whatsapp='48999990003';});
  await pg.getByRole('button',{name:'Abrir WhatsApp',exact:true}).click();assert.equal(await pg.evaluate(()=>__aberturas.length),1);
  await pg.evaluate(()=>{CLIENTES.find(c=>c.id==='cb').whatsapp='48999990002';__LOJA.clientes.cb.whatsapp='48999990004';});
  await pg.evaluate(()=>convidarCliente('cb'));
  assert.equal(await pg.locator('#previaMensagem').count(),0);assert((await pg.locator('#toast').innerText()).includes('contato mudou'));
  await pg.evaluate(async()=>{irPara('chamados');await abrirOrdem('refFicticia');__LOJA.ordens.refFicticia.status='recebido';});
  await pg.evaluate(()=>avisarWhats('refFicticia'));assert.equal(await pg.locator('#previaMensagem').count(),0);
  assert((await pg.locator('#toast').innerText()).includes('chamado mudou'));
  await pg.evaluate(()=>{__LOJA.ordens.refFicticia.status='aberto';});
  await pg.evaluate(()=>avisarWhats('refFicticia'));await pg.waitForSelector('#previaMensagem');
  await pg.getByRole('button',{name:'Cancelar prévia',exact:true}).click();assert.equal(await pg.evaluate(()=>__aberturas.length),1);
  await pg.evaluate(()=>{irPara('avulsos');novoOrcAvulso();editando.dados.nome='Nome fictício';editando.dados.telefone='48 99999-1234 ramal 567';editando.dados.itens=[{descricao:'Item',qtd:'1',valorUnit:'10'}];formOrcAvulso();});
  await pg.evaluate(()=>whatsOrcAvulso());assert.equal(await pg.locator('#previaMensagem').count(),0);
  await pg.evaluate(()=>{editando.dados.telefone='48999990001';});await pg.evaluate(()=>whatsOrcAvulso());await pg.waitForSelector('#previaMensagem');
  await pg.evaluate(()=>editando.dados.titulo='alteração do conteúdo');await pg.getByRole('button',{name:'Abrir WhatsApp',exact:true}).click();assert.equal(await pg.evaluate(()=>__aberturas.length),1);
  await pg.evaluate(()=>{editando=null;irPara('semana');});
  let espera=pg.waitForEvent('download');await pg.getByRole('button',{name:'Baixar lista CSV'}).click();
  const minimo=fs.readFileSync(await (await espera).path(),'utf8');
  assert(minimo.includes('OS-DUP')&&!minimo.includes('NOME-FICTICIO')&&!minimo.includes('refFicticia')&&!minimo.includes('ORIGINAL-FICTICIO'));
  await pg.selectOption('#perfilCsv','conferencia');espera=pg.waitForEvent('download');await pg.getByRole('button',{name:'Baixar lista CSV'}).click();
  const detalhe=fs.readFileSync(await (await espera).path(),'utf8');
  assert(detalhe.includes('NOME-FICTICIO')&&detalhe.includes('refFicticia')&&detalhe.includes('"\' =ORIGINAL-FICTICIO"'));
  assert(!detalhe.includes('00000000000')&&!detalhe.includes('RUA-FICTICIA')&&!detalhe.includes('48999990001'));
  assert.equal(await pg.locator('#perfilCsv').inputValue(),'minimo');
  await pg.evaluate(()=>{irPara('avulsos');novoOrcAvulso();editando.dados.nome='名字 '+('Árvore longa '.repeat(40));editando.dados.itens=[{descricao:'Serviço fictício (parênteses) — ação',qtd:'1',valorUnit:'10'}];formOrcAvulso();});
  espera=pg.waitForEvent('download');await pg.getByRole('button',{name:'Gerar PDF (baixar)',exact:true}).click();
  const dl=await espera,nome=dl.suggestedFilename(),pdf=fs.readFileSync(await dl.path());
  assert(nome.includes('名字')&&nome.endsWith('.pdf')&&Buffer.byteLength(nome)<=120);
  assert(pdf.subarray(0,5).toString()==='%PDF-'&&pdf.toString('latin1').includes('[U+540D]')&&pdf.toString('latin1').includes('%%EOF'));
  if(process.env.PDF_FIXTURE_DIR)fs.writeFileSync(path.join(process.env.PDF_FIXTURE_DIR,'exportacao-unicode.pdf'),pdf);
  await pg.evaluate(async()=>{
   window.__downloadsBloqueados=0;HTMLAnchorElement.prototype.click=function(){__downloadsBloqueados++;};
   agMostrar('agRevalidar');
   await entregarPDF(new Blob(['fixture'],{type:'application/pdf'}),'teste.pdf','Teste','baixar',()=>true);
   await entregarPDF(new Blob(['fixture'],{type:'application/pdf'}),'teste.pdf','Teste','compartilhar',()=>true);
  });
  assert.deepEqual(await pg.evaluate(()=>[__downloadsBloqueados,__partilhas.length]),[0,1]);
  assert.equal(await pg.evaluate(()=>Object.keys(__LOJA.ordens).length),2);
  console.log('Exportações: contatos e OS conferidos, prévia/cancelamento/conta/tela, corrida de seleção, CSV mínimo e fórmula neutralizada, filename Unicode/A4 e 320/390 aprovados.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
