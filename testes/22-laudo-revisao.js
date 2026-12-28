const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const pg=await b.newPage({viewport:{width:390,height:844}});
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|\/sw\.js(\?|$)/,r=>r.abort());
  pg.on('dialog',d=>d.accept());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{
    const foto=cor=>{const canvas=document.createElement('canvas');canvas.width=16;canvas.height=16;const c=canvas.getContext('2d');c.fillStyle=cor;c.fillRect(0,0,16,16);return canvas.toDataURL('image/jpeg');};
    const a=foto('red'),b=foto('blue');
    __LOJA.clientes={c1:{nomeFantasia:'Cliente original fictício',endereco:'Endereço fictício'}};
    __LOJA.chopeiras={h1:{codigo:'TESTE',clienteId:'c1',marca:'Marca original'}};
    __LOJA.fotos={f1:{clienteId:'c1',dataUrl:a}};
    const pecas=[{descricao:'Peça fictícia',qtd:1,valorUnit:12.34}];
    __LOJA.ordens={o1:{numero:'OS-TESTE',clienteId:'c1',chopeiraId:'h1',chopeiraCodigo:'TESTE',status:'concluido',
      historico:[],agenda:{},fotos:['f1'],servicos:[{tipo:'Limpeza',detalhe:'Serviço original fictício',quando:'2026-01-01'}],
      decisaoCliente:{valor:'aprovado'},orcamento:{itens:[{...pecas[0],tipo:'peca'}],totalPecas:12.34,totalServico:0,total:12.34},
      laudo:{numero:'LAUDO-LEGADO',emitidoEm:'2026-01-01T12:00:00Z',tecnico:'Técnico fictício',problemaConstatado:'Texto antigo',componentes:[],servicoExecutado:'Serviço antigo',recomendacoes:'',pecas},
      fotoTesteAlternativa:b}};
    const o=__LOJA.ordens.o1;
    o.laudo.contexto=contextoLaudo(o,__LOJA.clientes.c1,__LOJA.chopeiras.h1);
    __salvarLoja();
  });
  await pg.reload();await pg.waitForSelector('#nav button');
  const legado=await pg.evaluate(()=>JSON.stringify(__LOJA.ordens.o1.laudo));
  async function abrir(){await pg.evaluate(async()=>{irPara('chamados');await abrirOrdem('o1');});}
  await abrir();await pg.locator('button:has-text("Refazer")').click();
  await pg.fill('#l_constatado','Revisão fictícia dois');
  await pg.evaluate(()=>{editando.laudo.componentes.push({nome:'Ensaio fictício',ensaios:'Medição fictícia',conclusao:'Observação'});verOrdem();});
  assert.equal(await pg.locator('#l_constatado').inputValue(),'Revisão fictícia dois');
  await pg.evaluate(()=>{window.__modoLote='rejeitar';});
  await pg.locator('#btLaudo').click();await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('falha sintética'));
  assert.equal(await pg.evaluate(()=>JSON.stringify(__LOJA.ordens.o1.laudo)),legado);
  assert.equal(await pg.evaluate(()=>__LOJA.ordens.o1.laudosAnteriores),undefined);
  // Mudança da foto entre preflight e transação bloqueia emissão.
  await pg.evaluate(()=>{
    window.__dbLaudo=db;
    window.__fotoAntiga=__LOJA.fotos.f1.dataUrl;
    db={...__dbLaudo,runTransaction:(fn,acompanhar)=>{
      __LOJA.fotos.f1.dataUrl=__LOJA.ordens.o1.fotoTesteAlternativa;__salvarLoja();
      return __dbLaudo.runTransaction(fn,acompanhar);
    }};
  });
  await pg.locator('#btLaudo').click();await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('Evidência fotográfica mudou'));
  assert.equal(await pg.evaluate(()=>JSON.stringify(__LOJA.ordens.o1.laudo)),legado);
  await pg.evaluate(()=>{db=__dbLaudo;__LOJA.fotos.f1.dataUrl=__fotoAntiga;__salvarLoja();});
  await pg.locator('#btLaudo').click();await pg.waitForFunction(()=>__LOJA.ordens.o1.laudo.revisao===2);
  await pg.waitForSelector('button:has-text("Refazer")');
  const rev2=await pg.evaluate(()=>JSON.stringify(__LOJA.ordens.o1.laudo));
  assert.equal(await pg.evaluate(()=>JSON.stringify(__LOJA.ordens.o1.laudosAnteriores[0])),legado);
  assert((await pg.evaluate(()=>__LOJA.ordens.o1.laudo.contexto.fotoProvas[0].sha)).length===64);
  assert.equal(await pg.evaluate(()=>__LOJA.ordens.o1.laudo.contexto.cliente.nome),'Cliente original fictício');
  // Revisão antiga não absorve novas informações/evidência diferente.
  await pg.evaluate(()=>{
    __LOJA.fotos.f1.dataUrl=__LOJA.ordens.o1.fotoTesteAlternativa;
    __LOJA.clientes.c1.nomeFantasia='Cliente posterior fictício';__LOJA.chopeiras.h1.marca='Marca posterior';
    __LOJA.ordens.o1.servicos.push({tipo:'Outro',detalhe:'Serviço posterior',quando:'2026-02-01'});
    __salvarLoja();
  });
  await pg.reload();await pg.waitForSelector('#nav button');await abrir();
  await pg.evaluate(()=>{
    window.__laudoPdf=null;window.__escreverOriginal=escreverPDF;
    escreverPDF=(p,imagens,dados)=>{__laudoPdf={nome:dados.cliente.nome,equip:dados.equipamento.marcaModelo,
      total:dados.totais,servicos:dados.servicos.map(x=>x.detalhe),ids:Object.keys(imagens),indisponiveis:dados.fotosIndisponiveis,rev:dados.revisao};return __escreverOriginal(p,imagens,dados);};
    Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false});HTMLAnchorElement.prototype.click=function(){};
  });
  await pg.evaluate(()=>baixarLaudo());
  const pdf=await pg.evaluate(()=>__laudoPdf);
  assert.equal(pdf.nome,'Cliente original fictício');assert.equal(pdf.equip,'Marca original');
  assert(pdf.total.includes('12,34'));assert.deepEqual(pdf.servicos,['Serviço original fictício']);
  assert.deepEqual(pdf.ids,[]);assert.equal(pdf.indisponiveis,1);
  // Resposta perdida na próxima revisão: não reemitir nem duplicar arquivo antigo.
  await pg.locator('button:has-text("Refazer")').click();await pg.fill('#l_servico','Revisão três fictícia');
  await pg.evaluate(()=>{window.__modoLote='resposta-perdida';});
  await pg.locator('#btLaudo').click();await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('resposta sintética perdida'));
  assert.equal(await pg.evaluate(()=>__LOJA.ordens.o1.laudo.revisao),3);
  assert.equal(await pg.evaluate(()=>__LOJA.ordens.o1.laudosAnteriores.length),2);
  assert.equal(await pg.evaluate(()=>JSON.stringify(__LOJA.ordens.o1.laudosAnteriores[1])),rev2);
  await pg.locator('#btLaudo').click();assert.equal(await pg.evaluate(()=>__LOJA.ordens.o1.laudosAnteriores.length),2);
  await pg.reload();await pg.waitForSelector('#nav button');await pg.evaluate(()=>irPara('chamados'));
  await pg.locator('button:has-text("Conferir edição anterior")').click();await pg.waitForFunction(()=>lerEnvioFicha()===null);
  await abrir();
  assert.equal(await pg.locator('#btPdfRev0').count(),1,'histórico com número e contexto comprovados conserva PDF');
  await pg.evaluate(()=>{
    window.__laudoPdf=null;window.__escreverOriginal=escreverPDF;
    escreverPDF=(p,imagens,dados)=>{__laudoPdf={nome:dados.cliente.nome,rev:dados.revisao,ids:Object.keys(imagens)};return __escreverOriginal(p,imagens,dados);};
    Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false});HTMLAnchorElement.prototype.click=function(){};
  });
  await pg.evaluate(()=>baixarLaudo(1));assert.deepEqual(await pg.evaluate(()=>__laudoPdf),{nome:'Cliente original fictício',rev:2,ids:[]});
  await pg.evaluate(()=>baixarLaudo());assert.deepEqual(await pg.evaluate(()=>__laudoPdf),{nome:'Cliente posterior fictício',rev:3,ids:['f1']});
  // Edição concorrente da OS após montagem impede sobrescrever evidência.
  await pg.locator('button:has-text("Refazer")').click();await pg.fill('#l_recomenda','Tentativa');
  await pg.evaluate(()=>{__LOJA.ordens.o1.laudo.recomendacoes='Edição concorrente fictícia';__salvarLoja();});
  await pg.locator('#btLaudo').click();await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('OS mudou'));
  assert.equal(await pg.evaluate(()=>__LOJA.ordens.o1.laudo.recomendacoes),'Edição concorrente fictícia');
  assert.equal(await pg.evaluate(()=>__LOJA.ordens.o1.laudosAnteriores.length),2);
  console.log('Laudos: revisão preservada, campos, evidência concorrente, falha/recuperação, PDF congelado e histórico legado aprovados.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});