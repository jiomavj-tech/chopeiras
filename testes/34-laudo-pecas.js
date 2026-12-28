const assert=require('node:assert/strict');
const fs=require('fs'),os=require('os'),path=require('path');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'laudo-pecas-fixture-'));
 try{
  const pg=await b.newPage({viewport:{width:390,height:844},timezoneId:'America/Sao_Paulo'});
  pg.on('dialog',d=>d.accept());
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  await pg.addInitScript(()=>Object.defineProperty(navigator,'canShare',{value:()=>false}));
  await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|\/sw\.js(\?|$)/,r=>r.abort());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{
   __LOJA.clientes={c1:{nomeFantasia:'Cliente fictício'}};
   __LOJA.chopeiras={h1:{codigo:'FIC-01',clienteId:'c1',marca:'Marca fictícia'}};
   const c={tipo:'Compressor',marca:'Marca fictícia',modelo:'MODELO-A',serie:'0007',spec:'Especificação fictícia',obs:'Observação posterior'};
   const o={numero:'OS-FICTICIA',clienteId:'c1',chopeiraId:'h1',chopeiraCodigo:'FIC-01',status:'concluido',problemaRelatado:'Teste fictício',historico:[],fotos:[],
    servicos:[{tipo:'Troca de peça',detalhe:'Detalhe histórico fictício',componente:c},
      {tipo:'Troca de peça',detalhe:'Motivo explicitado',componente:c,substituicao:{modo:'substituir',linha:0,anterior:{...c,serie:'0001',obs:'Observação anterior'},mesmosDados:false}}],
    decisaoCliente:{valor:'aprovado'},orcamento:{itens:[{tipo:'peca',descricao:'PECA-ORCADA',qtd:2,valorUnit:17.5},{tipo:'peca',descricao:'PECA-SO-ORCADA',qtd:1,valorUnit:11}],total:46}};
   const l={numero:'LAU-ANTIGO',revisao:1,emitidoEm:'2026-12-01T12:00:00Z',tecnico:'Técnico fictício',problemaConstatado:'Constatação antiga',componentes:[],servicoExecutado:'Serviço antigo',recomendacoes:'',pecas:[{descricao:'PECA-REVISAO-ANTIGA',qtd:1,valorUnit:8}]};
   l.contexto=contextoLaudo(o,__LOJA.clientes.c1,__LOJA.chopeiras.h1,[]);
   __LOJA.ordens={o1:{...o,laudo:l},o2:{...o,numero:'OS-NOVA'}};
   __salvarLoja();
  });
  await pg.reload();await pg.waitForSelector('#nav button');
  await pg.evaluate(async()=>{irPara('chamados');await abrirOrdem('o1');});
  const legado=await pg.evaluate(()=>JSON.stringify(__LOJA.ordens.o1.laudo));
  async function baixar(botao,nome){
    const espera=pg.waitForEvent('download');await pg.click(botao);const dl=await espera;
    const destino=path.join(tmp,nome);await dl.saveAs(destino);const txt=fs.readFileSync(destino,'latin1');
    const texto=Array.from(txt.matchAll(/\(((?:\\.|[^\\()])*)\) Tj/g),m=>m[1].replace(/\\([0-7]{3}|[\\()])/g,(_,x)=>x.length===3?String.fromCharCode(parseInt(x,8)):x)).join(' ');
    return {txt,texto,destino};
  }
  const velho=await baixar('#btPdf','antes.pdf');assert(velho.texto.includes('Peças substituídas')&&velho.texto.includes('PECA-REVISAO-ANTIGA'));
  await pg.click('button:has-text("Refazer como revisão")');
  assert.equal(await pg.evaluate(()=>editando.laudo.pecas.length),0);
  assert.equal(await pg.evaluate(()=>editando.laudo.pecasOrcadas.length),2);
  assert.equal(await pg.evaluate(()=>editando.laudo.pecasAnteriores.length),1);
  await pg.fill('#qtdOrcada0','1');await pg.click('button:has-text("Declarar substituição")');
  await pg.click('#btLaudo');await pg.waitForFunction(()=>__LOJA.ordens.o1.laudo.revisao===2);
  await pg.locator('#btPdfRev0').waitFor({state:'attached'});
  await pg.locator('details').filter({has:pg.locator('#btPdfRev0')}).locator('summary').click();
  assert.equal(await pg.evaluate(()=>JSON.stringify(__LOJA.ordens.o1.laudosAnteriores[0])),legado);
  const l=await pg.evaluate(()=>__LOJA.ordens.o1.laudo);assert.equal(l.criterioPecas,2);assert.equal(l.versaoVinculo,1);assert.equal(l.contexto.ordemId,'o1');
  assert.equal(l.pecas.length,1);assert.equal(l.pecas[0].qtd,1);assert.equal(l.contexto.pecasOrcadas[0].qtd,2);
  assert.equal(l.contexto.pecasOrcadas[0].valorUnit,17.5);
  assert.equal(l.contexto.servicos[1].substituicao.anterior.obs,'Observação anterior');
  assert.equal(l.contexto.servicos[1].componente.obs,'Observação posterior');
  const depois=await baixar('#btPdfRev0','depois.pdf');
  assert.equal(depois.texto,velho.texto,'renderização histórica não reinterpretada');
  const novo=await baixar('#btPdf','novo.pdf');
  for(const v of ['Peças declaradas substituídas nesta revisão','Orçamento aprovado','PECA-ORCADA','PECA-SO-ORCADA','não comprova execução','Observação anterior','Observação posterior','Detalhe histórico fictício','Motivo explicitado','sem confirmação estruturada de troca'])assert(novo.texto.includes(v),'PDF perdeu '+v);
  assert(!novo.texto.includes('PECA-REVISAO-ANTIGA'));
  assert.equal(await pg.evaluate(()=>__LOJA.ordens.o1.orcamento.total),46);
  await pg.evaluate(async()=>abrirOrdem('o2'));
  await pg.click('button:has-text("Emitir o laudo")');
  assert.equal(await pg.evaluate(()=>editando.laudo.pecas.length),0);
  await pg.fill('#l_constatado','Constatação nova');await pg.click('#btLaudo');
  await pg.waitForFunction(()=>__LOJA.ordens.o2.laudo?.criterioPecas===2);
  assert.equal(await pg.evaluate(()=>__LOJA.ordens.o2.laudo.pecas.length),0);
  assert.equal(await pg.evaluate(()=>__LOJA.ordens.o2.laudo.contexto.pecasOrcadas.length),2);
  if(process.env.PDF_FIXTURE_DIR)for(const n of ['antes.pdf','depois.pdf','novo.pdf'])fs.copyFileSync(path.join(tmp,n),path.join(process.env.PDF_FIXTURE_DIR,n));
  console.log('Laudo: histórico renderizado sem alteração, revisão explícita, peças orçadas separadas, declaração de quantidade real, obs/substituição congeladas.');
 }finally{await b.close();fs.rmSync(tmp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exit(1);});
